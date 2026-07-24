/**
 * Per-tool help content for the in-page help drawer (press H).
 * Keys match CSTools id / path segment.
 * Each entry: title, summary, steps (detailed how-to), tips, privacy.
 */
(function (global) {
  "use strict";

  var HELP = {
    cryptoguard: {
      title: "CryptoGuard (AES)",
      summary: "Encrypt or decrypt text with AES-GCM-256 entirely in your browser. Not encryption for files — use File Encryptor for that.",
      steps: [
        "Open CryptoGuard from the dashboard.",
        "Choose Encrypt or Decrypt at the top.",
        "Encrypt: type or paste the secret message in the input box.",
        "Enter a strong passphrase (long and unique — you will need the same one to decrypt).",
        "Click Encrypt. Copy the Base64 package from the output.",
        "Decrypt: paste the Base64 package, enter the same passphrase, click Decrypt.",
        "Clear the page (C or Clear) when finished on a shared computer.",
      ],
      tips: [
        "Output packages salt + IV + ciphertext as Base64 — keep the whole string intact.",
        "Wrong passphrase fails decryption (GCM integrity check).",
        "Requires HTTPS or localhost for Web Crypto.",
      ],
      privacy: "No keys or plaintext leave this device — Web Crypto runs locally.",
    },
    "cipher-tool": {
      title: "Classical Cipher",
      summary: "Educational Caesar and substitution ciphers. Fun for learning — not for real secrecy.",
      steps: [
        "Open Classical Cipher.",
        "Enter the text you want to transform.",
        "Pick Caesar (shift) or Substitution (26-letter key).",
        "For Caesar: set shift 0–25. For Substitution: enter or generate a 26-letter unique alphabet key.",
        "Choose Encrypt or Decrypt, then run.",
        "Use Swap if you want to feed the output back as input for experiments.",
      ],
      tips: [
        "These ciphers are historically interesting but easy to break.",
        "Use CryptoGuard for modern encryption of real secrets.",
      ],
      privacy: "Processing stays in the browser.",
    },
    "password-generator": {
      title: "Password Generator",
      summary: "Create strong random passwords with length and character options.",
      steps: [
        "Open Password Generator.",
        "Set length (prefer 16+ characters).",
        "Toggle character classes: uppercase, lowercase, numbers, symbols.",
        "Click Generate.",
        "Copy the password into a vault or password manager.",
        "Clear the page when done on a shared device.",
      ],
      tips: ["Avoid reusing passwords across sites.", "Generation uses secure browser randomness when available."],
      privacy: "Generation is client-side.",
    },
    "password-strength": {
      title: "Password Strength",
      summary: "Estimate strength/entropy of a candidate password as you type.",
      steps: [
        "Open Password Strength.",
        "Type or paste a candidate password in the field.",
        "Watch the meter and feedback update live.",
        "Improve the password using the tips shown (length, variety, avoid common patterns).",
        "Clear the field when finished.",
      ],
      tips: ["Meters are heuristics, not guarantees.", "Unique + long beats complex-but-short."],
      privacy: "Analysis stays in the browser — the password is not sent to a server.",
    },
    "password-manager": {
      title: "Password Vault",
      summary: "Zero-knowledge-oriented vault for storing credentials.",
      steps: [
        "Open Password Vault (/vault).",
        "Unlock with your master secret / passphrase.",
        "Add a new entry: site/name, username, password, optional notes.",
        "Save the entry, then lock the vault when finished.",
        "To view later: unlock again and open the entry.",
      ],
      tips: [
        "If you lose the master unlock material, recovery may be impossible by design.",
        "Do not share your master passphrase.",
      ],
      privacy: "Designed so the server cannot read vault secrets.",
    },
    "file-encryptor": {
      title: "File Encryptor",
      summary: "Encrypt or decrypt whole files with a passphrase in the browser.",
      steps: [
        "Open File Encryptor.",
        "Choose Encrypt or Decrypt mode.",
        "Select the file from your device.",
        "Enter a strong passphrase (same one later to decrypt).",
        "Run the action and download the result file.",
        "Store the passphrase safely; without it the file cannot be recovered.",
      ],
      tips: ["Very large files may be slow (browser memory).", "Keep a backup of important originals until you verify decrypt works."],
      privacy: "File crypto runs client-side.",
    },
    "digital-signature": {
      title: "Digital Signature (HMAC)",
      summary: "Sign or verify text/file integrity with a shared secret (HMAC-SHA256).",
      steps: [
        "Open Digital Signature (HMAC).",
        "Choose Input Type: Text or File.",
        "Enter your data (type text or pick a file).",
        "Enter the Shared Secret Key (both parties must know the same key).",
        "Choose Sign Data or Verify Signature tabs.",
        "Sign: click Process (Sign), copy the hex signature.",
        "Verify: paste the signature to check, click Process (Verify), read VALID or INVALID.",
      ],
      tips: ["HMAC needs a shared secret, not public certificates.", "Any change to data or wrong key makes verification fail."],
      privacy: "Signing happens in the browser.",
    },
    "hashing-utility": {
      title: "Hashing Utility",
      summary: "Compute one-way hashes for integrity checks and identifiers.",
      steps: [
        "Open Hashing Utility.",
        "Enter or paste the text to hash.",
        "Select the algorithm (e.g. SHA-256).",
        "Generate the hash.",
        "Copy the digest for notes, manifests, or comparison.",
      ],
      tips: ["Hashes cannot be decrypted.", "Prefer SHA-256+ for security uses; MD5 is for legacy only."],
      privacy: "Hashing is client-side.",
    },
    "hash-cracker": {
      title: "Hash Cracker",
      summary: "Educational dictionary attack against weak hashes using a common wordlist.",
      steps: [
        "Open Hash Cracker (for learning only).",
        "Paste a hash you are allowed to test (e.g. a lab hash of a weak password).",
        "Select algorithm if offered, then start the wordlist attack.",
        "If the password is in the common list, a match is shown.",
        "Strong or salted hashes will not crack here — that is expected.",
      ],
      tips: ["Only demos common passwords.", "Never use against systems you do not own or lack permission to test."],
      privacy: "Local demo; use ethically.",
    },
    "encoder-decoder": {
      title: "Encoder / Decoder",
      summary: "Base64, URL, Hex and related text transforms. Encoding is not encryption.",
      steps: [
        "Open Encoder / Decoder.",
        "Pick Encode or Decode mode.",
        "Choose the format (Base64, URL, Hex, etc.).",
        "Paste your text into the input.",
        "Convert and copy the output.",
      ],
      tips: ["Anyone can reverse encoding without a password.", "For file ↔ Base64 use the Base64 File tool."],
      privacy: "Client-side conversion.",
    },
    "jwt-debugger": {
      title: "JWT Debugger",
      summary: "Inspect JWT header and payload claims without needing a backend.",
      steps: [
        "Open JWT Debugger.",
        "Paste a full JWT (three Base64 parts separated by dots).",
        "Review decoded header and payload claims.",
        "Clear the token when finished — tokens can contain personal data.",
      ],
      tips: ["Prefer not pasting production tokens on shared machines.", "Signature verification depends on algorithm and secret/key."],
      privacy: "Decode in browser.",
    },
    "sqli-scanner": {
      title: "SQLi Tester",
      summary: "Basic SQL injection checks for authorized testing only.",
      steps: [
        "Confirm you own the target or have written permission to test.",
        "Open SQLi Tester.",
        "Enter the URL (and parameters if required by the tool UI).",
        "Run the scan.",
        "Review findings carefully — false positives are possible.",
      ],
      tips: ["Unauthorized scanning can be illegal.", "Not a full penetration test."],
      privacy: "Requests go to the target you specify.",
    },
    steganography: {
      title: "Steganography",
      summary: "Hide AES-protected messages inside images (LSB-style) with a password.",
      steps: [
        "Open Steganography.",
        "Encode: upload a cover image (prefer PNG).",
        "Enter the secret message and a password.",
        "Encode/embed, then download the stego image.",
        "Decode: upload the stego image, enter the same password, extract the message.",
      ],
      tips: ["Capacity depends on image size.", "Social apps often re-compress and destroy hidden bits."],
      privacy: "Crypto + embedding run in the browser.",
    },
    pastebin: {
      title: "Secure Pastebin",
      summary: "Share text with client-side encryption; server holds ciphertext.",
      steps: [
        "Open Secure Pastebin.",
        "Write or paste the text you want to share.",
        "Create the encrypted paste (set expiry if offered).",
        "Copy the full share link carefully (it may include key material after #).",
        "Send the link over a trusted channel. The recipient opens it to read.",
      ],
      tips: ["Lose the link/key → content may be unrecoverable.", "Do not post the full link in public if the key is in the URL."],
      privacy: "Server holds ciphertext; key material designed for client-only sharing.",
    },
    "file-share": {
      title: "Secure File Share",
      summary: "Encrypt a file in the browser, upload the ciphertext, and share a download link.",
      steps: [
        "Open Secure File Share.",
        "Click to select the file (max size depends on host limits, often up to 100 MB).",
        "Optional: set an access password and/or restrict to an email.",
        "Click Encrypt & Upload and wait for progress to finish.",
        "Copy the share link only after “File Ready!” appears.",
        "Send the link securely. Recipient opens it (and password if set) to download.",
      ],
      tips: [
        "The decryption key is often in the link after # — do not strip it.",
        "Only share links over trusted channels.",
      ],
      privacy: "Encryption is client-oriented before storage/share.",
    },
    "metadata-tool": {
      title: "Metadata Viewer",
      summary: "View or strip image EXIF metadata (GPS, camera, timestamps).",
      steps: [
        "Open Metadata Viewer.",
        "Upload an original photo (not one already re-saved by social apps).",
        "Inspect the listed metadata fields.",
        "If offered, strip metadata and download a clean copy before sharing.",
      ],
      tips: ["Many chat/social downloads already have EXIF stripped.", "Use camera originals to see full GPS/camera data."],
      privacy: "Processing in browser.",
    },
    "image-redactor": {
      title: "Image Redactor",
      summary: "Permanently obscure sensitive regions before sharing screenshots.",
      steps: [
        "Open Image Redactor.",
        "Upload the screenshot or photo.",
        "Paint/draw over sensitive areas (IDs, emails, faces, tokens).",
        "Export/download the redacted image.",
        "Share only the new file; delete the original if it contained secrets.",
      ],
      tips: ["Prefer heavy blur/pixelation over thin black bars alone."],
      privacy: "Client-side editing.",
    },
    "watermark-tool": {
      title: "Watermark & Signer",
      summary: "Add visible watermarks and/or invisible ownership signals to images.",
      steps: [
        "Open Watermark & Signer.",
        "Upload the image.",
        "Enter watermark text and/or logo options as shown.",
        "Position the mark (presets or drag on preview).",
        "Export the watermarked image.",
      ],
      tips: ["Visible marks deter casual reuse; not a legal copyright registration by themselves."],
      privacy: "Client-side image processing.",
    },
    "threat-lookup": {
      title: "Threat Lookup",
      summary: "Query aggregated threat intel for IPs, URLs, or hashes.",
      steps: [
        "Open Threat Lookup.",
        "Enter an indicator: IP, URL, or file hash.",
        "Run the lookup.",
        "Review results from configured providers (e.g. VirusTotal, AbuseIPDB).",
        "Treat results as intelligence signals, not automatic proof of guilt.",
      ],
      tips: ["The indicator is sent to third-party APIs.", "Follow your org’s data policies."],
      privacy: "Networked tool — submissions leave your browser.",
    },
    "threat-news": {
      title: "Threat News",
      summary: "Security news feeds for quick awareness.",
      steps: [
        "Open Threat News.",
        "Scan headlines and open items of interest.",
        "Verify important stories at the original publisher before acting.",
      ],
      tips: ["Headlines are starting points, not final incident truth."],
      privacy: "Fetches feed content from configured sources.",
    },
    "whois-lookup": {
      title: "WHOIS Lookup",
      summary: "Domain registration-style information lookup.",
      steps: [
        "Open WHOIS Lookup.",
        "Enter a domain (e.g. example.com).",
        "Run WHOIS.",
        "Read returned fields (registrar, dates, name servers — often partially redacted).",
      ],
      tips: ["Many TLDs hide registrant personal details."],
      privacy: "Queries external WHOIS infrastructure.",
    },
    "subnet-calc": {
      title: "Subnet Calculator",
      summary: "IP/CIDR math: network, broadcast, hosts, masks.",
      steps: [
        "Open Subnet Calculator.",
        "Enter an IP address and prefix (e.g. 192.168.1.10 / 24).",
        "Compute / calculate.",
        "Copy network, broadcast, mask, and host range into your notes or lab.",
      ],
      tips: ["Great for network design homework and labs."],
      privacy: "Client-side calculation.",
    },
    "redirect-checker": {
      title: "Redirect Tracer",
      summary: "Follow HTTP redirect chains and status codes.",
      steps: [
        "Open Redirect Tracer.",
        "Paste a full URL (include https://).",
        "Trace redirects.",
        "Inspect each hop’s status code and URL — useful for phishing or open-redirect checks.",
      ],
      tips: ["Only probe URLs you may investigate."],
      privacy: "Server/network requests to the target URL chain.",
    },
    "url-shortener": {
      title: "URL Shortener",
      summary: "Create short links for convenience.",
      steps: [
        "Open URL Shortener.",
        "Paste the long destination URL.",
        "Click Shorten.",
        "Copy the short link and share it.",
        "Recipients open the short link and are redirected to the original URL.",
      ],
      tips: ["Verify destinations before clicking unknown short links from strangers."],
      privacy: "Destination URLs are stored to resolve shorts.",
    },
    "qr-generator": {
      title: "QR Generator",
      summary: "Create QR codes from text or URLs.",
      steps: [
        "Open QR Generator.",
        "Enter text or a URL.",
        "Generate the QR code.",
        "Download or screenshot the image to share.",
      ],
      tips: ["Anyone with the image can scan secrets encoded in a QR."],
      privacy: "Generation is client-side.",
    },
    totp: {
      title: "TOTP Generator",
      summary: "Generate time-based one-time passwords (RFC 6238) from a Base32 secret.",
      steps: [
        "Open TOTP Generator.",
        "Paste your authenticator Base32 secret (from the service’s MFA setup).",
        "Set digits, period (usually 30s), and algorithm if needed.",
        "Copy the live code before the timer refreshes.",
        "Clear the page when finished — never leave MFA secrets on shared PCs.",
      ],
      tips: ["Never paste production MFA secrets on untrusted devices."],
      privacy: "Codes are computed entirely in your browser.",
    },
    "regex-tester": {
      title: "Regex Tester",
      summary: "Test JavaScript regular expressions against sample text.",
      steps: [
        "Open Regex Tester.",
        "Enter a pattern (e.g. \\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}\\b).",
        "Set flags if needed (g = all matches, i = ignore case).",
        "Paste test text below.",
        "Review match list and capture groups.",
      ],
      tips: ["Invalid patterns show an error immediately.", "Uses the browser’s RegExp engine."],
      privacy: "Fully client-side.",
    },
    "text-diff": {
      title: "Text Diff",
      summary: "Line-by-line comparison of two texts.",
      steps: [
        "Open Text Diff.",
        "Paste original text in panel A (left).",
        "Paste modified text in panel B (right).",
        "Click Compare.",
        "Read green (+) added and red (−) removed lines.",
      ],
      tips: ["Great for configs and small logs.", "Huge files may slow the browser."],
      privacy: "Comparison never leaves this device.",
    },
    "cert-decoder": {
      title: "Certificate Decoder",
      summary: "Inspect PEM certificates and CSRs; compute fingerprints.",
      steps: [
        "Open Certificate Decoder.",
        "Paste a full PEM block including BEGIN and END lines.",
        "Click Decode.",
        "Review type, size, fingerprints, and subject/issuer if available.",
      ],
      tips: ["Subject/issuer needs browser X509 support.", "Use OpenSSL for deep ASN.1 dumps."],
      privacy: "Parsing is local — PEMs are not uploaded.",
    },
    "uuid-generator": {
      title: "UUID & Secrets",
      summary: "Generate UUIDs, hex secrets, tokens, and PINs with Web Crypto.",
      steps: [
        "Open UUID & Secrets.",
        "Choose a format (UUID, hex secret, token, PIN, etc.).",
        "Set how many to generate.",
        "Click Generate.",
        "Copy results and store them securely (vault, secrets manager).",
      ],
      tips: ["Uses crypto.getRandomValues.", "Don’t reuse API tokens across services."],
      privacy: "Generation is client-side.",
    },
    "secret-note": {
      title: "Encrypted Note",
      summary: "AES-GCM encrypt a short note with a passphrase (PBKDF2).",
      steps: [
        "Open Encrypted Note.",
        "Choose Encrypt or Decrypt.",
        "Encrypt: write the note, set a passphrase (min length if required), encrypt, copy the package.",
        "Share ciphertext and password on separate channels.",
        "Decrypt: paste the package, enter the same passphrase, decrypt.",
      ],
      tips: ["Losing the passphrase means losing the note.", "Clear fields after use."],
      privacy: "Encryption runs only in your browser.",
    },
    "base64-file": {
      title: "Base64 File",
      summary: "Encode any file to Base64 text, or decode Base64 back into a real downloadable file. Not encryption.",
      steps: [
        "Open Base64 File.",
        "ENCODE an image/file: select Encode file → Base64.",
        "Click the drop zone and choose your file (max 8 MB).",
        "Click Encode to Base64. Copy the long output text.",
        "DECODE back to a file: select Decode Base64 → file.",
        "Paste the Base64 text into the box (or encode first then switch mode).",
        "Set Filename for download with the correct extension — e.g. photo-restored.jpg, image.png, report.pdf.",
        "Use Quick fill chips if you need a starter name, then edit it.",
        "Click Decode & download. Open the file with the right app (Photos for .jpg, etc.).",
        "Do not leave the name blank or as a random .bin unless you know you need a raw binary.",
      ],
      tips: [
        "The extension tells your computer how to open the file (.jpg vs .png vs .pdf).",
        "Base64 is reversible by anyone — it is not a password.",
        "After encode, the tool can suggest a “-restored” filename from the original name.",
      ],
      privacy: "Processing stays in your browser — the file is not uploaded for conversion.",
    },
    "cron-explainer": {
      title: "Cron Explainer",
      summary: "Translate 5-field cron expressions into plain English.",
      steps: [
        "Open Cron Explainer.",
        "Paste a 5-field cron string (minute hour day-of-month month day-of-week), e.g. 0 9 * * 1-5.",
        "Or pick a preset (daily, every 15 minutes, weekdays, etc.).",
        "Read the plain-English summary and field-by-field breakdown.",
      ],
      tips: ["Supports common * / ranges and lists.", "Not a full next-run calendar simulator."],
      privacy: "Fully client-side.",
    },
    "json-formatter": {
      title: "JSON / YAML Formatter",
      summary: "Pretty-print, minify, and validate JSON; simple YAML → JSON.",
      steps: [
        "Open JSON / YAML Formatter.",
        "Paste JSON or simple YAML into the input.",
        "Choose Pretty JSON, Minify, or YAML → JSON.",
        "Fix any validation errors shown.",
        "Copy the output.",
      ],
      tips: ["YAML support is a simple subset, not full YAML 1.2."],
      privacy: "Client-side only.",
    },
    "pwned-check": {
      title: "Password Breach Check",
      summary: "Check a password against Have I Been Pwned using k-anonymity (hash prefix only).",
      steps: [
        "Open Password Breach Check.",
        "Type the password you want to check.",
        "Click Check.",
        "Read whether it appears in known breaches and how often (if reported).",
        "If found, change that password everywhere it was reused.",
      ],
      tips: ["Only a SHA-1 prefix is sent to HIBP.", "Still use unique passwords even if not found."],
      privacy: "External API — hash prefix only leaves the device.",
    },
    "ssh-fingerprint": {
      title: "SSH Key Fingerprint",
      summary: "Compute fingerprints for OpenSSH public keys.",
      steps: [
        "Open SSH Key Fingerprint.",
        "Paste a full public key line (type + base64 + optional comment), e.g. from id_ed25519.pub.",
        "Compute fingerprints.",
        "Copy SHA-256 (and MD5 if shown) to verify host keys or authorized_keys.",
      ],
      tips: ["MD5 may be unavailable in some browsers’ Web Crypto."],
      privacy: "Client-side — keys are not uploaded.",
    },
    "contrast-checker": {
      title: "Contrast Checker",
      summary: "WCAG contrast ratios between two colors for accessibility.",
      steps: [
        "Open Contrast Checker.",
        "Pick foreground (text) and background colors (picker or hex).",
        "Read the contrast ratio and AA/AAA pass/fail for normal and large text.",
        "Adjust colors until requirements pass for your UI.",
      ],
      tips: ["Large text thresholds differ from body text."],
      privacy: "Client-side.",
    },
  };

  function getHelpForPath(pathname) {
    var p = (pathname || "").replace(/\/+$/, "") || "/";
    var seg = p.split("/").filter(Boolean)[0] || "";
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
    if (seg === "base64-file") return HELP["base64-file"];
    if (HELP[seg]) return HELP[seg];
    if (global.CSTools) {
      var t = CSTools.findByPath(pathname);
      if (t && HELP[t.id]) return HELP[t.id];
      if (t) {
        return {
          title: t.name,
          summary: t.cat + " tool in CyberSuite.",
          steps: [
            "Open the tool from the dashboard or press Ctrl+K and search its name.",
            "Follow the labeled fields on the page top to bottom.",
            "Use the on-screen primary button to run the action.",
            "Copy or download results, then Clear (C) when handling secrets.",
          ],
          tips: ["Press H for this help drawer on any tool page.", "See FAQ for deeper notes."],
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
