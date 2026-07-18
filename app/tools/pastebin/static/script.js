document.addEventListener('DOMContentLoaded', function () {
    console.log("Secure Pastebin Script Loaded.");

    // --- PART 1: LOGIC FOR THE "CREATE PASTE" PAGE ---
    const pasteForm = document.getElementById('paste-form');

    if (pasteForm) {
        pasteForm.addEventListener('submit', handleCreatePaste);
    }

    async function handleCreatePaste(event) {
        event.preventDefault();

        const contentElem = document.getElementById('paste_content');
        const expirationElem = document.getElementById('paste_expiration');
        const allowedEmailElem = document.getElementById('allowed_email'); // [NEW]
        const statusElem = document.getElementById('form-status');
        const resultArea = document.getElementById('result-area');
        const urlInput = document.getElementById('generated-paste-url');
        const createBtn = document.getElementById('create-paste-btn');

        const plaintext = contentElem.value;
        const expiration = expirationElem.value;
        const allowedEmail = allowedEmailElem ? allowedEmailElem.value.trim() : null; // [NEW]

        if (!plaintext.trim()) {
            statusElem.textContent = 'Content cannot be empty.';
            statusElem.className = 'info-message-pb'; // Use info class for visibility
            statusElem.style.display = 'block';
            statusElem.style.color = '#ef4444';
            return;
        }

        createBtn.disabled = true;
        statusElem.textContent = 'Generating key...';
        statusElem.className = 'info-message-pb';
        statusElem.style.display = 'block';
        statusElem.style.color = 'var(--accent)';

        try {
            // 1. Generate Key
            const key = await window.crypto.subtle.generateKey(
                { name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]
            );
            const iv = window.crypto.getRandomValues(new Uint8Array(12));

            // 2. Encrypt
            statusElem.textContent = 'Encrypting paste...';
            const enc = new TextEncoder().encode(plaintext);
            const encrypted = await window.crypto.subtle.encrypt(
                { name: "AES-GCM", iv: iv }, key, enc
            );

            // 3. Combine IV + Data
            const combined = new Uint8Array(iv.length + encrypted.byteLength);
            combined.set(iv);
            combined.set(new Uint8Array(encrypted), iv.length);
            const blobB64 = btoa(String.fromCharCode.apply(null, combined));

            // 4. Export Key
            const jwk = await window.crypto.subtle.exportKey("jwk", key);
            const keyStr = btoa(JSON.stringify(jwk));

            // 5. Send to Server
            statusElem.textContent = 'Saving to server...';
            const response = await fetch('/pastebin/api/create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    encrypted_content: blobB64,
                    expiration: expiration,
                    allowed_email: allowedEmail // [NEW] Send restriction
                })
            });

            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Server error.');

            // 6. Show Link
            const link = `${window.location.origin}/pastebin/${data.paste_id}#${keyStr}`;
            urlInput.value = link;
            resultArea.style.display = 'block';
            statusElem.style.display = 'none';
            pasteForm.reset();

        } catch (err) {
            console.error(err);
            statusElem.textContent = `Error: ${err.message}`;
            statusElem.style.color = '#ef4444';
        } finally {
            createBtn.disabled = false;
        }
    }

    // --- PART 2: LOGIC FOR THE "VIEW PASTE" PAGE ---
    const pasteViewer = document.getElementById('paste-viewer');
    if (pasteViewer) {
        handleLoadAndDecrypt();
    }

    async function handleLoadAndDecrypt() {
        const pasteId = pasteViewer.dataset.pasteId;
        const statusDiv = document.getElementById('view-status');
        const statusText = statusDiv.querySelector('p');
        const contentArea = document.getElementById('paste-content-area');
        const contentBox = document.getElementById('paste-content-view');

        try {
            // 1. Get Key
            const keyStr = window.location.hash.substring(1);
            if (!keyStr) throw new Error('Decryption key missing from URL.');

            // 2. Fetch Data
            statusText.textContent = 'Fetching encrypted paste...';
            const response = await fetch(`/pastebin/api/get/${pasteId}`);
            const data = await response.json();

            if (!response.ok) {
                // [NEW] Handle Access Control Errors
                if (response.status === 401) {
                    throw new Error(`This paste is restricted. <br><a href="/auth/login" class="btn-primary" style="display:inline-block; margin-top:10px; padding:8px 15px; text-decoration:none;">Log In to View</a>`);
                }
                if (response.status === 403) {
                    throw new Error("Access Denied: You are not the authorized recipient.");
                }
                throw new Error(data.error || 'Paste not found.');
            }

            // 3. Decrypt
            statusText.textContent = 'Decrypting...';
            const jwk = JSON.parse(atob(keyStr));
            const key = await window.crypto.subtle.importKey(
                "jwk", jwk, { name: "AES-GCM" }, true, ["decrypt"]
            );
            
            const encryptedBytes = Uint8Array.from(atob(data.encrypted_content), c => c.charCodeAt(0));
            const iv = encryptedBytes.slice(0, 12);
            const dataBody = encryptedBytes.slice(12);

            const decrypted = await window.crypto.subtle.decrypt(
                { name: "AES-GCM", iv: iv }, key, dataBody
            );
            const plaintext = new TextDecoder().decode(decrypted);

            // 4. Show Content
            statusDiv.style.display = 'none';
            contentArea.style.display = 'block';
            contentBox.value = plaintext;
            
            // Show copy button
            const copyBtn = document.getElementById('copy-content-btn');
            if(copyBtn) copyBtn.style.display = 'block';

        } catch (err) {
            // [FIX] Render HTML in error message for the Login link
            statusDiv.innerHTML = `<i class="fas fa-exclamation-triangle" style="color: #ef4444; font-size: 3rem; margin-bottom:15px;"></i><p style="color: #ef4444; font-weight:600;">${err.message}</p>`;
        }
    }

    // --- COPY FUNCTIONALITY ---
    const copyUrlBtn = document.getElementById('copy-url-btn');
    if (copyUrlBtn) {
        copyUrlBtn.addEventListener('click', () => copyToClipboard(document.getElementById('generated-paste-url'), copyUrlBtn));
    }

    const copyContentBtn = document.getElementById('copy-content-btn');
    if (copyContentBtn) {
        copyContentBtn.addEventListener('click', () => copyToClipboard(document.getElementById('paste-content-view'), copyContentBtn));
    }

    function copyToClipboard(inputElement, buttonElement) {
        if (!inputElement || !inputElement.value) return;
        inputElement.select();
        navigator.clipboard.writeText(inputElement.value).then(() => {
            const originalText = buttonElement.innerHTML; // Save icon+text
            buttonElement.textContent = 'Copied!';
            setTimeout(() => { buttonElement.innerHTML = originalText; }, 2000);
        }).catch(() => alert('Failed to copy.'));
    }
});