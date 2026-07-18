from flask import render_template, request, jsonify
from flask_login import login_required
import whois
from . import bp

@bp.route('/')
@login_required
def index():
    return render_template('index_whois.html')

@bp.route('/query', methods=['POST'])
@login_required
def query_domain():
    data = request.get_json(silent=True) or {}
    domain = (data.get('domain') or '').strip()
    if not domain:
        return jsonify({'error': 'Domain is required'}), 400

    try:
        w = whois.whois(domain)
        result = {}
        items = w.items() if hasattr(w, 'items') else []
        for key, value in items:
            if value:
                result[key] = str(value)
        if not result:
            # Some whois libs return attrs instead of mapping
            for key in ('domain_name', 'registrar', 'creation_date', 'expiration_date', 'name_servers', 'status', 'emails'):
                val = getattr(w, key, None)
                if val:
                    result[key] = str(val)
        if not result:
            return jsonify({'error': 'No WHOIS data returned for this domain.'}), 404
        return jsonify(result)
    except Exception as e:
        msg = str(e) or 'WHOIS lookup failed'
        if 'rate' in msg.lower() or 'limit' in msg.lower():
            return jsonify({'error': 'Rate limited by WHOIS backend. Wait and retry.'}), 429
        return jsonify({'error': msg}), 500