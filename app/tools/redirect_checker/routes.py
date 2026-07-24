from flask import render_template, request, jsonify, current_app
from flask_login import login_required
import requests
import ipaddress
import re
from urllib.parse import urljoin
from socket import getaddrinfo, AF_INET, AF_INET6
from . import bp 

# --- SSRF Mitigation Helper Functions ---
def is_private_ip(ip_str):
    try:
        ip_obj = ipaddress.ip_address(ip_str)
        return (
            ip_obj.is_private
            or ip_obj.is_reserved
            or ip_obj.is_loopback
            or ip_obj.is_unspecified
            or ip_obj.is_link_local
            or ip_obj.is_multicast
            or ip_obj.is_link_local
        )
    except ValueError:
        return True  # fail closed

def resolve_and_check_ip(url):
    """Return True if the URL host resolves to a blocked (private/local) address."""
    try:
        parsed = requests.utils.urlparse(url)
        if parsed.scheme not in ("http", "https", ""):
            return True
        hostname = (parsed.hostname or "").strip().lower()
        if not hostname:
            return True
        if hostname in ("localhost", "metadata.google.internal", "metadata"):
            return True
        # Strip IPv6 brackets handled by urlparse.hostname
        for family, _, _, _, sockaddr in getaddrinfo(hostname, None):
            if family in (AF_INET, AF_INET6):
                ip_address = sockaddr[0]
                if is_private_ip(ip_address):
                    return True
        return False
    except Exception:
        return True  # fail closed on DNS errors

# --- Helper to find HTML Meta Refresh ---
def get_meta_refresh(content):
    # Looks for <meta http-equiv="refresh" content="0; url=http://..." />
    # Regex explains: Find 'refresh', find 'url=', capture the URL until the closing quote
    match = re.search(r'(?i)<meta[^>]*http-equiv=["\']?refresh["\']?[^>]*content=["\']?\d+;\s*url=([^"\'>]+)', content)
    if match:
        return match.group(1)
    return None

# --- Blueprint Routes ---

@bp.route('/')
@login_required 
def index(): 
    return render_template('redirect_checker_index.html') 


@bp.route('/trace', methods=['POST'])
@login_required
def trace_redirects_api():
    data = request.get_json(silent=True) or {}
    start_url = (data.get('url') or data.get('target') or data.get('link') or '').strip()
    if not start_url:
        return jsonify({'error': 'URL is required.'}), 400

    # SSRF Check
    if not start_url.startswith('http://') and not start_url.startswith('https://'):
        start_url = 'http://' + start_url
    
    if resolve_and_check_ip(start_url):
        return jsonify({'error': 'SSRF Blocked: Restricted IP.'}), 403

    redirect_history = []
    current_url = start_url
    error_message = None 
    
    # Headers to mimic a real Chrome browser on Windows
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Sec-Ch-Ua': '"Not_A Brand";v="8", "Chromium";v="120", "Google Chrome";v="120"',
        'Sec-Ch-Ua-Mobile': '?0',
        'Sec-Ch-Ua-Platform': '"Windows"',
        'Upgrade-Insecure-Requests': '1',
        'Referer': 'https://www.google.com/'
    }
    
    session = requests.Session()
    session.headers.update(headers)

    max_hops = 10
    hop_count = 0

    try:
        while hop_count < max_hops:
            hop_count += 1
            
            # CRITICAL: allow_redirects=False so we can inspect every step manually
            response = session.get(current_url, timeout=10, allow_redirects=False, verify=True)
            
            status_code = response.status_code
            location = response.headers.get('Location')
            
            # Check for Meta Refresh if status is 200 (The LinkedIn Fix)
            meta_refresh_url = None
            if status_code == 200:
                meta_refresh_url = get_meta_refresh(response.text)
                if meta_refresh_url:
                    # Found a hidden redirect!
                    location = meta_refresh_url
                    # Handle relative URLs in meta refresh
                    location = urljoin(current_url, location)
                    status_code = "200 (Meta Refresh)" # Mark it clearly for the user

            # Record the hop
            redirect_history.append({
                'hop': hop_count,
                'status_code': status_code,
                'url': current_url,
                'location_header': location if location else 'Final Destination'
            })

            # Decide what to do next
            if location:
                # Re-check every hop (open redirect chain → internal IP SSRF)
                next_url = location
                if not next_url.startswith("http://") and not next_url.startswith("https://"):
                    next_url = urljoin(current_url, next_url)
                if resolve_and_check_ip(next_url):
                    error_message = "SSRF Blocked: redirect pointed at a restricted IP."
                    break
                current_url = next_url
                # If it was a 3xx or Meta Refresh, we loop again
            else:
                # No location header and no meta refresh = Final Destination
                break
                
    except requests.exceptions.TooManyRedirects:
        error_message = "Redirect loop detected."
    except requests.exceptions.RequestException as e:
        error_message = "Connection error."
        current_app.logger.warning(f"Redirect error: {e}")
    except Exception as e:
        error_message = "Server error."
        current_app.logger.error(f"Error: {e}", exc_info=True)

    # Empty history = failed before first successful hop (avoid IndexError)
    if not redirect_history:
        return jsonify({
            'error': error_message or 'Could not reach URL.',
            'original_url': start_url,
            'final_url': start_url,
            'final_status_code': None,
            'redirect_history': [],
            'error_while_tracing': error_message or 'Could not reach URL.',
        }), 200

    # Prepare response
    final_hop = redirect_history[-1]
    
    # Clean up the output for the final card
    final_status = final_hop['status_code']
    if isinstance(final_status, str): # Clean up "200 (Meta Refresh)" to just "200" for the big number
        final_status = 200

    response_data = {
        'original_url': start_url,
        'final_url': final_hop['url'], # The last URL we requested is the final one
        'final_status_code': final_status,
        'redirect_history': redirect_history,
    }
    
    if error_message:
        response_data['error_while_tracing'] = error_message 

    return jsonify(response_data)