/**
 * CyberSuite tool catalog — shared by search, command palette, recent tools.
 * privacy: "local" | "domain" | "external"
 */
(function (global) {
  "use strict";

  var TOOLS = [
    { id: "cryptoguard", name: "CryptoGuard (AES)", href: "/cryptoguard/", cat: "Crypto", icon: "fa-shield-alt", keywords: "aes gcm encrypt decrypt cipher password", privacy: "local" },
    { id: "cipher-tool", name: "Classical Cipher", href: "/cipher-tool/", cat: "Crypto", icon: "fa-user-secret", keywords: "caesar substitution encrypt", privacy: "local" },
    { id: "password-generator", name: "Pass Generator", href: "/password-generator/", cat: "Crypto", icon: "fa-asterisk", keywords: "password generate random", privacy: "local" },
    { id: "password-strength", name: "Pass Strength", href: "/password-strength/", cat: "Crypto", icon: "fa-key", keywords: "password strength entropy", privacy: "local" },
    { id: "password-manager", name: "Password Vault", href: "/vault/", cat: "Crypto", icon: "fa-lock", keywords: "vault password manager", privacy: "local" },
    { id: "file-encryptor", name: "File Encryptor", href: "/file-encryptor/", cat: "Crypto", icon: "fa-file-archive", keywords: "file encrypt aes", privacy: "local" },
    { id: "digital-signature", name: "Digital Signature", href: "/digital-signature/", cat: "Crypto", icon: "fa-signature", keywords: "hmac sign verify", privacy: "local" },
    { id: "totp", name: "TOTP Generator", href: "/totp/", cat: "Crypto", icon: "fa-mobile-screen-button", keywords: "otp totp 2fa authenticator", privacy: "local" },
    { id: "secret-note", name: "Encrypted Note", href: "/secret-note/", cat: "Crypto", icon: "fa-note-sticky", keywords: "encrypt note aes passphrase message", privacy: "local" },
    { id: "uuid-generator", name: "UUID & Secrets", href: "/uuid-generator/", cat: "Crypto", icon: "fa-fingerprint", keywords: "uuid token secret random pin", privacy: "local" },
    { id: "hashing-utility", name: "Hashing Utility", href: "/hashing-utility/", cat: "Analyze", icon: "fa-hashtag", keywords: "hash md5 sha", privacy: "local" },
    { id: "hash-cracker", name: "Hash Cracker", href: "/hash-cracker/", cat: "Analyze", icon: "fa-bolt", keywords: "crack wordlist hash", privacy: "local" },
    { id: "encoder-decoder", name: "Encoder/Decoder", href: "/encoder-decoder/", cat: "Analyze", icon: "fa-exchange-alt", keywords: "base64 url hex encode", privacy: "local" },
    { id: "jwt-debugger", name: "JWT Debugger", href: "/jwt-debugger/", cat: "Analyze", icon: "fa-id-badge", keywords: "jwt token decode", privacy: "local" },
    { id: "regex-tester", name: "Regex Tester", href: "/regex-tester/", cat: "Analyze", icon: "fa-asterisk", keywords: "regex regular expression match", privacy: "local" },
    { id: "text-diff", name: "Text Diff", href: "/text-diff/", cat: "Analyze", icon: "fa-code-compare", keywords: "diff compare text lines", privacy: "local" },
    { id: "cert-decoder", name: "Cert Decoder", href: "/cert-decoder/", cat: "Analyze", icon: "fa-certificate", keywords: "x509 certificate csr pem ssl tls", privacy: "local" },
    { id: "sqli-scanner", name: "SQLi Tester", href: "/sqli-scanner/", cat: "Analyze", icon: "fa-bug", keywords: "sql injection test", privacy: "external" },
    { id: "steganography", name: "Steganography", href: "/steganography/", cat: "Files", icon: "fa-eye-slash", keywords: "hide image stego", privacy: "local" },
    { id: "file-share", name: "Secure File Share", href: "/file-share/", cat: "Files", icon: "fa-share-square", keywords: "share encrypt file", privacy: "domain" },
    { id: "pastebin", name: "Secure Pastebin", href: "/pastebin/", cat: "Files", icon: "fa-paste", keywords: "paste encrypted text", privacy: "domain" },
    { id: "metadata-tool", name: "Metadata Viewer", href: "/metadata-tool/", cat: "Files", icon: "fa-camera", keywords: "exif metadata strip", privacy: "local" },
    { id: "image-redactor", name: "Image Redactor", href: "/redactor/", cat: "Files", icon: "fa-eraser", keywords: "blur redact image", privacy: "local" },
    { id: "watermark-tool", name: "Watermark & Signer", href: "/watermark/", cat: "Files", icon: "fa-copyright", keywords: "watermark sign image", privacy: "local" },
    { id: "qr-generator", name: "QR Generator", href: "/qr-generator/", cat: "Network", icon: "fa-qrcode", keywords: "qr code", privacy: "local" },
    { id: "url-shortener", name: "URL Shortener", href: "/s/", cat: "Network", icon: "fa-link", keywords: "shorten url link", privacy: "domain" },
    { id: "redirect-checker", name: "Redirect Tracer", href: "/redirect-checker/", cat: "Network", icon: "fa-route", keywords: "redirect trace url", privacy: "external" },
    { id: "threat-lookup", name: "Threat Lookup", href: "/threat-lookup/", cat: "Network", icon: "fa-search", keywords: "ip url virus threat", privacy: "external" },
    { id: "threat-news", name: "Threat News", href: "/threat-news/", cat: "Network", icon: "fa-newspaper", keywords: "news security feed", privacy: "external" },
    { id: "whois-lookup", name: "WHOIS Lookup", href: "/whois-lookup/", cat: "Network", icon: "fa-globe", keywords: "whois domain", privacy: "external" },
    { id: "subnet-calc", name: "Subnet Calculator", href: "/subnet-calc/", cat: "Network", icon: "fa-network-wired", keywords: "subnet cidr ip", privacy: "local" },
    { id: "base64-file", name: "Base64 File", href: "/base64-file/", cat: "Files", icon: "fa-file-code", keywords: "base64 file encode decode", privacy: "local" },
    { id: "cron-explainer", name: "Cron Explainer", href: "/cron-explainer/", cat: "Analyze", icon: "fa-clock", keywords: "cron schedule job expression", privacy: "local" },
    { id: "json-formatter", name: "JSON / YAML Formatter", href: "/json-formatter/", cat: "Analyze", icon: "fa-code", keywords: "json yaml pretty minify format", privacy: "local" },
    { id: "pwned-check", name: "Password Breach Check", href: "/pwned-check/", cat: "Crypto", icon: "fa-user-shield", keywords: "hibp pwned breach password k-anonymity", privacy: "external" },
    { id: "ssh-fingerprint", name: "SSH Key Fingerprint", href: "/ssh-fingerprint/", cat: "Network", icon: "fa-terminal", keywords: "ssh key fingerprint ed25519 rsa", privacy: "local" },
    { id: "contrast-checker", name: "Contrast Checker", href: "/contrast-checker/", cat: "Analyze", icon: "fa-palette", keywords: "wcag contrast color accessibility", privacy: "local" },
  ];

  var CAT_ORDER = ["Crypto", "Analyze", "Files", "Network"];

  function searchTools(query) {
    var q = (query || "").toLowerCase().trim();
    if (!q) return TOOLS.slice();
    return TOOLS.filter(function (t) {
      var hay = (t.name + " " + t.cat + " " + t.keywords + " " + t.id).toLowerCase();
      return hay.indexOf(q) !== -1;
    });
  }

  function findByPath(pathname) {
    var p = (pathname || "").replace(/\/+$/, "") || "/";
    for (var i = 0; i < TOOLS.length; i++) {
      var h = TOOLS[i].href.replace(/\/+$/, "");
      if (p === h || p.indexOf(h + "/") === 0 || p.indexOf(h) === 0) return TOOLS[i];
    }
    return null;
  }

  global.CSTools = {
    list: TOOLS,
    categories: CAT_ORDER,
    search: searchTools,
    findByPath: findByPath,
  };
})(window);
