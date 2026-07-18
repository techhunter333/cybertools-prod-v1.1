import ipaddress
import socket

import requests
from flask import render_template, request, jsonify
from flask_login import login_required
from urllib.parse import urlparse, parse_qs, urlencode, urlunparse
from . import bp

# Common payloads to test
PAYLOADS = ["'", "\"", "1=1", "' OR '1'='1", "\"; --"]

# Common SQL Error signatures in HTML responses
SQL_ERRORS = [
    "you have an error in your sql syntax",
    "warning: mysql",
    "unclosed quotation mark after the character string",
    "quoted string not properly terminated",
    "sqlstate"
]


def _is_blocked_host(hostname: str) -> bool:
    """Block loopback / private / link-local targets (SSRF)."""
    if not hostname:
        return True
    host = hostname.split("%")[0].strip("[]").lower()
    if host in ("localhost", "metadata.google.internal"):
        return True
    try:
        infos = socket.getaddrinfo(host, None)
    except socket.gaierror:
        return True
    for info in infos:
        ip_str = info[4][0]
        try:
            ip = ipaddress.ip_address(ip_str)
        except ValueError:
            return True
        if (
            ip.is_private
            or ip.is_loopback
            or ip.is_link_local
            or ip.is_reserved
            or ip.is_multicast
            or ip.is_unspecified
        ):
            return True
    return False


@bp.route('/')
@login_required
def index():
    return render_template('index_sqli.html')

@bp.route('/scan', methods=['POST'])
@login_required
def scan_url():
    data = request.get_json(silent=True) or {}
    target_url = (data.get('url') or '').strip()
    if not target_url:
        return jsonify({'error': 'URL is required'}), 400
    
    if not (target_url.startswith('http://') or target_url.startswith('https://')):
        target_url = 'http://' + target_url

    results = []
    
    try:
        # 1. Parse URL to find parameters
        parsed = urlparse(target_url)
        if parsed.scheme not in ("http", "https"):
            return jsonify({'error': 'Only http/https URLs are allowed.'}), 400
        if _is_blocked_host(parsed.hostname or ""):
            return jsonify({'error': 'SSRF blocked: private or local targets are not allowed.'}), 403

        params = parse_qs(parsed.query)
        
        if not params:
            return jsonify({'error': 'No parameters found in URL to test (e.g., ?id=1).'}), 400

        # 2. Test each parameter
        for param in params:
            for payload in PAYLOADS:
                # Construct malicious URL
                test_params = params.copy()
                test_params[param] = [payload] # Replace value with payload
                new_query = urlencode(test_params, doseq=True)
                test_url = urlunparse(parsed._replace(query=new_query))
                
                # Send Request
                try:
                    resp = requests.get(test_url, timeout=5, allow_redirects=False)
                    # Check for errors in response
                    for error in SQL_ERRORS:
                        if error in resp.text.lower():
                            results.append({
                                'parameter': param,
                                'payload': payload,
                                'vulnerable': True,
                                'signature': error
                            })
                            break
                except Exception:
                    pass # Ignore timeouts/connection errors for scanning

        return jsonify({'results': results, 'count': len(results)})

    except Exception as e:
        return jsonify({'error': str(e)}), 500