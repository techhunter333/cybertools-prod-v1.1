/**
 * Per-tool help content for the in-page help drawer.
 * Keys match CSTools id / path segment.
 */
(function (global) {
  "use strict";

  var HELP = {
    cryptoguard: {
      title: "CryptoGuard (AES)",
      summary: "Encrypt or decrypt text with AES-GCM-256 entirely in your browser.",
      steps: [
        "Choose Encrypt or Decrypt.",
        "Enter plaintext (or Base64 ciphertext) and a strong passphrase.",
        "Run the action, then copy the output. Clear fields when finished.",
      ],
      tips: [
        "Output packages salt + IV + ciphertext as Base64.",
        "Wrong passphrase fails decryption (GCM integrity check).",
        "Requires a secure context (HTTPS or localhost).",
      ],
      privacy: "No keys leave this device — Web Crypto runs locally.",
    },
    "cipher-tool": {
      title: "Classical Cipher",
      summary: "Educational Caesar and substitution ciphers — not for real secrecy.",
      steps: [
        "Enter text and pick Caesar or Substitution.",
        "Set shift (0–25) or a 26-letter unique key.",
        "Encrypt or decrypt; use Swap to move output back to input.",
      ],
      tips: [
        "These ciphers are historically interesting but easy to break.",
        "Use CryptoGuard for modern encryption.",
      ],
      privacy: "Processing stays in the browser.",
    },
    "password-generator": {
      title: "Password Generator",
      summary: "Create strong random passwords with length and character options.",
      steps: ["Set length and character classes.", "Generate.", "Copy into a vault and clear the page."],
      tips: ["Prefer 16+ characters.", "Avoid reusing passwords across sites."],
      privacy: "Generation is client-side.",
    },
    "password-strength": {
      title: "Password Strength",
      summary: "Estimate strength/entropy as you type.",
      steps: ["Enter a candidate password.", "Review the meter and tips.", "Clear when done."],
      tips: ["Meters are heuristics, not guarantees.", "Unique + long beats complex-but-short."],
      privacy: "Analysis stays in the browser.",
    },
    "password-manager": {
      title: "Password Vault",
      summary: "Zero-knowledge-oriented vault for credentials.",
      steps: ["Unlock with your master secret.", "Add or view entries.", "Lock when finished."],
      tips: ["If you lose the master unlock material, recovery may be impossible by design."],
      privacy: "Designed so the server cannot read vault secrets.",
    },
    "file-encryptor": {
      title: "File Encryptor",
      summary: "Encrypt or decrypt whole files with a passphrase in the browser.",
      steps: ["Choose encrypt or decrypt.", "Select a file and passphrase.", "Download the result."],
      tips: ["Very large files may be slow (browser memory).", "Keep passphrases safe."],
      privacy: "File crypto runs client-side.",
    },
    "digital-signature": {
      title: "Digital Signature (HMAC)",
      summary: "Sign or verify content with a shared secret (HMAC).",
      steps: ["Pick sign or verify.", "Provide data and secret.", "Generate or check the signature."],
      tips: ["HMAC needs a shared secret, not public certificates."],
      privacy: "Signing happens in the browser.",
    },
    "hashing-utility": {
      title: "Hashing Utility",
      summary: "Compute one-way hashes for integrity checks.",
      steps: ["Enter text.", "Select algorithm.", "Copy the digest."],
      tips: ["Hashes cannot be decrypted.", "Prefer SHA-256+ for security uses."],
      privacy: "Hashing is client-side.",
    },
    "hash-cracker": {
      title: "Hash Cracker",
      summary: "Educational dictionary attack against weak hashes.",
      steps: ["Paste a hash.", "Run the wordlist attack.", "Review matches if any."],
      tips: ["Only demos common passwords.", "Not for attacking real systems."],
      privacy: "Local demo; use ethically.",
    },
    "encoder-decoder": {
      title: "Encoder / Decoder",
      summary: "Base64, URL, Hex and related transforms.",
      steps: ["Pick encode or decode mode.", "Choose format.", "Paste text and convert."],
      tips: ["Encoding is not encryption — anyone can reverse it."],
      privacy: "Client-side conversion.",
    },
    "jwt-debugger": {
      title: "JWT Debugger",
      summary: "Inspect JWT header and payload claims.",
      steps: ["Paste a JWT.", "Review decoded header/payload.", "Clear tokens after review."],
      tips: ["Tokens may contain sensitive claims.", "Verification depends on algorithm/secret."],
      privacy: "Decode in browser; avoid pasting production tokens on shared machines.",
    },
    "sqli-scanner": {
      title: "SQLi Tester",
      summary: "Basic SQL injection checks for authorized testing only.",
      steps: ["Enter a URL you own or may test.", "Run the scan.", "Review findings carefully."],
      tips: ["Unauthorized scanning can be illegal.", "Not a full penetration test."],
      privacy: "Requests go to the target you specify.",
    },
    steganography: {
      title: "Steganography",
      summary: "Hide AES-protected messages inside images (LSB-style).",
      steps: ["Upload a cover image.", "Set a password.", "Encode a message or decode from an image."],
      tips: ["Prefer PNG.", "Capacity depends on image size.", "Social apps may strip hidden bits."],
      privacy: "Crypto + embedding run in the browser.",
    },
    pastebin: {
      title: "Secure Pastebin",
      summary: "Share text with client-side encryption.",
      steps: ["Write your paste.", "Create encrypted share.", "Send the full link securely."],
      tips: ["Lose the link/key → content may be unrecoverable.", "Use expirations."],
      privacy: "Server holds ciphertext; key material designed for client-only sharing.",
    },
    "file-share": {
      title: "Secure File Share",
      summary: "Encrypt files in-browser and share a download link.",
      steps: ["Select a file.", "Encrypt and upload.", "Share the link (and password if used)."],
      tips: ["Large files depend on browser limits.", "Only share links over trusted channels."],
      privacy: "Encryption is client-oriented before storage/share.",
    },
    "metadata-tool": {
      title: "Metadata Viewer",
      summary: "View or strip image EXIF metadata (GPS, camera, etc.).",
      steps: ["Upload an image.", "Inspect metadata.", "Strip if needed and download."],
      tips: ["Social downloads often already stripped."],
      privacy: "Processing in browser.",
    },
    "image-redactor": {
      title: "Image Redactor",
      summary: "Permanently obscure sensitive regions before sharing screenshots.",
      steps: ["Upload image.", "Paint redaction areas.", "Export a new file."],
      tips: ["Prefer heavy blur over thin black bars alone."],
      privacy: "Client-side editing.",
    },
    "watermark-tool": {
      title: "Watermark & Signer",
      summary: "Add visible watermarks and/or invisible ownership signals.",
      steps: ["Upload image.", "Configure watermark/sign options.", "Export."],
      tips: ["Watermarks deter casual reuse; not a legal registration by themselves."],
      privacy: "Client-side image processing.",
    },
    "threat-lookup": {
      title: "Threat Lookup",
      summary: "Query aggregated threat intel for IPs, URLs, or hashes.",
      steps: ["Enter an indicator.", "Run lookup.", "Review provider results."],
      tips: ["Indicator is sent to third-party APIs.", "Follow your org’s data policies."],
      privacy: "Networked tool — submissions leave your browser.",
    },
    "threat-news": {
      title: "Threat News",
      summary: "Security news feeds for quick awareness.",
      steps: ["Open the feed.", "Scan headlines.", "Verify important stories at the source."],
      tips: ["Headlines are starting points, not final incident truth."],
      privacy: "Fetches feed content from configured sources.",
    },
    "whois-lookup": {
      title: "WHOIS Lookup",
      summary: "Domain registration-style information lookup.",
      steps: ["Enter a domain.", "Run WHOIS.", "Read returned fields."],
      tips: ["Many TLDs redact registrant details."],
      privacy: "Queries external WHOIS infrastructure.",
    },
    "subnet-calc": {
      title: "Subnet Calculator",
      summary: "IP/CIDR math: network, broadcast, hosts, masks.",
      steps: ["Enter IP and prefix.", "Compute.", "Copy results into notes/labs."],
      tips: ["Great for network design homework and labs."],
      privacy: "Client-side calculation.",
    },
    "redirect-checker": {
      title: "Redirect Tracer",
      summary: "Follow HTTP redirect chains and status codes.",
      steps: ["Paste a URL.", "Trace redirects.", "Inspect intermediate hops."],
      tips: ["Only probe URLs you may investigate."],
      privacy: "Server/network requests to the target URL chain.",
    },
    "url-shortener": {
      title: "URL Shortener",
      summary: "Create short links for convenience.",
      steps: ["Paste a long URL.", "Shorten.", "Copy the short link."],
      tips: ["Verify destinations before clicking unknown shorts."],
      privacy: "Destination URLs are stored to resolve shorts.",
    },
    "qr-generator": {
      title: "QR Generator",
      summary: "Create QR codes from text or URLs.",
      steps: ["Enter content.", "Generate.", "Download/share the image."],
      tips: ["Anyone with the image can scan secrets encoded in QR."],
      privacy: "Generation is client-side.",
    },
    totp: {
      title: "TOTP Generator",
      summary: "Generate time-based one-time passwords (RFC 6238) from a Base32 secret.",
      steps: ["Paste your authenticator Base32 secret.", "Pick digits/period/algorithm if needed.", "Copy the live code before it refreshes."],
      tips: ["Never paste production MFA secrets on shared devices.", "Clear the page when finished."],
      privacy: "Codes are computed entirely in your browser.",
    },
    "regex-tester": {
      title: "Regex Tester",
      summary: "Test JavaScript regular expressions against sample text.",
      steps: ["Enter a pattern and flags.", "Paste test text.", "Review match list and capture groups."],
      tips: ["Invalid patterns show an error immediately.", "Uses the browser’s RegExp engine."],
      privacy: "Fully client-side.",
    },
    "text-diff": {
      title: "Text Diff",
      summary: "Line-by-line comparison of two texts.",
      steps: ["Paste original text on the left.", "Paste modified text on the right.", "Read green (+) and red (−) lines."],
      tips: ["Great for configs and small logs.", "Large files may slow the browser."],
      privacy: "Comparison never leaves this device.",
    },
    "cert-decoder": {
      title: "Certificate Decoder",
      summary: "Inspect PEM certificates and CSRs; compute fingerprints.",
      steps: ["Paste a PEM block.", "Click Decode.", "Review type, size, and fingerprints."],
      tips: ["Subject/issuer needs a browser with X509Certificate support.", "Use OpenSSL for deep ASN.1 dumps."],
      privacy: "Parsing is local — PEMs are not uploaded.",
    },
    "uuid-generator": {
      title: "UUID & Secrets",
      summary: "Generate UUIDs, hex secrets, tokens, and PINs with Web Crypto.",
      steps: ["Choose a format and count.", "Generate.", "Copy and store securely."],
      tips: ["Uses crypto.getRandomValues.", "Don’t reuse API tokens across services."],
      privacy: "Generation is client-side.",
    },
    "secret-note": {
      title: "Encrypted Note",
      summary: "AES-GCM encrypt a short note with a passphrase (PBKDF2).",
      steps: ["Write a note and passphrase.", "Encrypt and copy the package.", "Decrypt later with the same passphrase."],
      tips: ["Share ciphertext and password on separate channels.", "Losing the passphrase means losing the note."],
      privacy: "Encryption runs only in your browser.",
    },
    "base64-file": {
      title: "Base64 File",
      summary: "Encode files to Base64 or decode Base64 to a downloadable file.",
      steps: ["Choose encode or decode.", "Pick a file or paste Base64.", "Copy or download the result."],
      tips: ["Large files may be slow in-browser (8 MB soft limit).", "Encoding is not encryption."],
      privacy: "Processing stays in your browser.",
    },
    "cron-explainer": {
      title: "Cron Explainer",
      summary: "Translate 5-field cron expressions into plain English.",
      steps: ["Paste a cron string or pick a preset.", "Read the field-by-field summary."],
      tips: ["Supports common * / ranges and lists.", "Not a full crontab simulator."],
      privacy: "Fully client-side.",
    },
    "json-formatter": {
      title: "JSON / YAML Formatter",
      summary: "Pretty-print, minify, and validate JSON; simple YAML → JSON.",
      steps: ["Paste input.", "Choose Pretty, Minify, or YAML → JSON.", "Copy the output."],
      tips: ["YAML support is a simple subset, not full YAML 1.2."],
      privacy: "Client-side only.",
    },
    "pwned-check": {
      title: "Password Breach Check",
      summary: "Check a password against Have I Been Pwned using k-anonymity.",
      steps: ["Type a password.", "Check.", "Review match count if any."],
      tips: ["Only a SHA-1 prefix is sent to HIBP.", "Still use unique passwords even if not found."],
      privacy: "External API — hash prefix only leaves the device.",
    },
    "ssh-fingerprint": {
      title: "SSH Key Fingerprint",
      summary: "Compute fingerprints for OpenSSH public keys.",
      steps: ["Paste a public key line.", "Compute.", "Copy SHA256 / MD5 results."],
      tips: ["MD5 may be unavailable in some browsers’ Web Crypto."],
      privacy: "Client-side.",
    },
    "contrast-checker": {
      title: "Contrast Checker",
      summary: "WCAG contrast ratios between two colors.",
      steps: ["Pick foreground and background.", "Read the ratio and AA/AAA results."],
      tips: ["Large text thresholds differ from body text."],
      privacy: "Client-side.",
    },
  };

  function getHelpForPath(pathname) {
    var p = (pathname || "").replace(/\/+$/, "") || "/";
    var seg = p.split("/").filter(Boolean)[0] || "";
    // map vault path
    if (seg === "vault") return HELP["password-manager"];
    if (seg === "redactor") return HELP["image-redactor"];
    if (seg === "watermark") return HELP["watermark-tool"];
    if (seg === "s") return HELP["url-shortener"];
    if (seg === "totp") return HELP.totp;
    if (seg === "regex-tester") return HELP["regex-tester"];
    if (seg === "text-diff") return HELP["text-diff"];
    if (seg === "cert-decoder") return HELP["cert-decoder"];
    if (seg === "uuid-generator") return HELP["uuid-generator"];
    if (seg === "secret-note") return HELP["secret-note"];
    if (HELP[seg]) return HELP[seg];
    if (global.CSTools) {
      var t = CSTools.findByPath(pathname);
      if (t && HELP[t.id]) return HELP[t.id];
      if (t) {
        return {
          title: t.name,
          summary: t.cat + " tool in CyberSuite.",
          steps: ["Open the tool from the dashboard.", "Follow on-screen labels.", "Use Clear when handling secrets."],
          tips: ["Press Ctrl+K to jump between tools.", "See FAQ for deeper notes."],
          privacy: "See Security & Trust for client vs server behavior.",
        };
      }
    }
    return null;
  }

  global.CSToolHelp = {
    all: HELP,
    getForPath: getHelpForPath,
  };
})(window);
