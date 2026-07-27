document.addEventListener('DOMContentLoaded', function() {
    const cryptoForm = document.getElementById('crypto-form');
    const operationInput = document.getElementById('operation-input');
    const textDataInput = document.getElementById('text-data');
    const textDataLabel = document.getElementById('text-data-label');
    const secretKeyInput = document.getElementById('secret-key');
    const submitBtn = document.getElementById('submit-btn');

    const outputArea = document.getElementById('output-area');
    const outputText = document.getElementById('output-text');
    const outputLabel = document.getElementById('output-label');
    const copyBtn = document.getElementById('copy-btn');

    const ajaxErrorMessageDiv = document.getElementById('ajax-error-message');
    const initialServerErrorDiv = document.getElementById('initial-server-error');

    const btnEncrypt = document.getElementById('btn-encrypt');
    const btnDecrypt = document.getElementById('btn-decrypt');

    if (!cryptoForm || !submitBtn) return;

    // Web Crypto requires a secure context (https or localhost)
    function cryptoAvailable() {
        return !!(window.crypto && window.crypto.subtle);
    }

    // --- UI Switcher ---
    function updateUIMode(mode) {
        operationInput.value = mode;
        hideError();
        if (initialServerErrorDiv) initialServerErrorDiv.style.display = 'none';

        if (mode === 'encrypt') {
            btnEncrypt.classList.add('active');
            btnDecrypt.classList.remove('active');
            textDataLabel.textContent = 'Plain Text';
            textDataInput.placeholder = 'Enter text to encrypt...';
            submitBtn.innerHTML = '<i class="fas fa-lock"></i> Encrypt Text';
            outputLabel.textContent = 'Encrypted Text (AES-GCM 256)';
        } else {
            btnDecrypt.classList.add('active');
            btnEncrypt.classList.remove('active');
            textDataLabel.textContent = 'Cipher Text (Base64)';
            textDataInput.placeholder = 'Enter Base64 text to decrypt...';
            submitBtn.innerHTML = '<i class="fas fa-unlock"></i> Decrypt Text';
            outputLabel.textContent = 'Decrypted Text (Plaintext)';
        }
        outputText.value = '';
        outputArea.style.display = 'none';
        outputArea.hidden = true;
        outputArea.classList.remove('is-visible');
        if (copyBtn) {
            copyBtn.style.display = 'none';
            copyBtn.hidden = true;
        }
        textDataInput.value = '';
    }

    if (btnEncrypt) btnEncrypt.addEventListener('click', function () { updateUIMode('encrypt'); });
    if (btnDecrypt) btnDecrypt.addEventListener('click', function () { updateUIMode('decrypt'); });

    // --- AES-GCM 256 via Web Crypto ---

    async function getKeyMaterial(password) {
        const enc = new TextEncoder();
        return window.crypto.subtle.importKey(
            'raw',
            enc.encode(password),
            { name: 'PBKDF2' },
            false,
            ['deriveBits', 'deriveKey']
        );
    }

    async function getDetails(password, salt) {
        const keyMaterial = await getKeyMaterial(password);
        return window.crypto.subtle.deriveKey(
            {
                name: 'PBKDF2',
                salt: salt,
                iterations: 100000,
                hash: 'SHA-256'
            },
            keyMaterial,
            { name: 'AES-GCM', length: 256 },
            false, // not extractable — faster + safer
            ['encrypt', 'decrypt']
        );
    }

    // Chunked base64 — avoids String.fromCharCode.apply stack/freeze on large buffers
    function buff_to_base64(buff) {
        const bytes = buff instanceof Uint8Array ? buff : new Uint8Array(buff);
        const chunk = 0x8000;
        let binary = '';
        for (let i = 0; i < bytes.length; i += chunk) {
            const sub = bytes.subarray(i, i + chunk);
            binary += String.fromCharCode.apply(null, sub);
        }
        return btoa(binary);
    }

    function base64_to_buff(b64) {
        const binary = atob(b64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        return bytes;
    }

    async function encryptGCM(text, password) {
        const salt = window.crypto.getRandomValues(new Uint8Array(16));
        const iv = window.crypto.getRandomValues(new Uint8Array(12));
        const key = await getDetails(password, salt);
        const enc = new TextEncoder();

        const encryptedContent = await window.crypto.subtle.encrypt(
            { name: 'AES-GCM', iv: iv },
            key,
            enc.encode(text)
        );

        const combined = new Uint8Array(salt.byteLength + iv.byteLength + encryptedContent.byteLength);
        combined.set(salt, 0);
        combined.set(iv, salt.byteLength);
        combined.set(new Uint8Array(encryptedContent), salt.byteLength + iv.byteLength);

        return buff_to_base64(combined);
    }

    async function decryptGCM(base64Cipher, password) {
        let combined;
        try {
            combined = base64_to_buff(base64Cipher);
        } catch (e) {
            throw new Error('Invalid Base64 ciphertext.');
        }

        if (combined.length < 28) throw new Error('Invalid ciphertext length.');
        const salt = combined.slice(0, 16);
        const iv = combined.slice(16, 28);
        const data = combined.slice(28);

        const key = await getDetails(password, salt);

        let decryptedContent;
        try {
            decryptedContent = await window.crypto.subtle.decrypt(
                { name: 'AES-GCM', iv: iv },
                key,
                data
            );
        } catch (e) {
            throw new Error('Decryption failed. Wrong key or corrupted data.');
        }

        return new TextDecoder().decode(decryptedContent);
    }

    // --- FORM HANDLER ---
    let busy = false;

    cryptoForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        event.stopPropagation();

        if (busy) return;
        busy = true;

        hideError();
        outputArea.style.display = 'none';
        outputArea.hidden = true;
        outputArea.classList.remove('is-visible');
        if (copyBtn) {
            copyBtn.style.display = 'none';
            copyBtn.hidden = true;
        }

        const currentOperation = operationInput.value || 'encrypt';
        const textData = textDataInput.value.trim();
        const secretKey = secretKeyInput.value;

        if (!textData || !secretKey) {
            showError('Please fill in all fields.');
            busy = false;
            return;
        }

        if (!cryptoAvailable()) {
            showError('Web Crypto is not available in this browser/context. Use localhost or HTTPS.');
            busy = false;
            return;
        }

        const prevHtml = submitBtn.innerHTML;
        submitBtn.disabled = true;
        submitBtn.textContent = 'Processing…';

        // Yield so the button label paints before heavy PBKDF2
        await new Promise(function (r) { setTimeout(r, 0); });

        try {
            let result = '';
            if (currentOperation === 'encrypt') {
                result = await encryptGCM(textData, secretKey);
            } else {
                result = await decryptGCM(textData, secretKey);
            }

            outputText.value = result;
            outputArea.hidden = false;
            outputArea.classList.add('is-visible');
            outputArea.style.display = 'block';
            if (copyBtn) {
                copyBtn.hidden = false;
                copyBtn.style.display = 'inline-flex';
            }
        } catch (error) {
            console.error(error);
            showError(error && error.message ? error.message : 'Operation failed.');
        } finally {
            submitBtn.disabled = false;
            submitBtn.innerHTML = prevHtml || (currentOperation === 'encrypt'
                ? '<i class="fas fa-lock"></i> Encrypt Text'
                : '<i class="fas fa-unlock"></i> Decrypt Text');
            busy = false;
        }
    });

    // --- UTILS ---
    function hideError() {
        if (!ajaxErrorMessageDiv) return;
        if (window.CyberAlert && window.CyberAlert.hide) {
            window.CyberAlert.hide(ajaxErrorMessageDiv);
            return;
        }
        ajaxErrorMessageDiv.textContent = '';
        ajaxErrorMessageDiv.classList.add('is-hidden');
        ajaxErrorMessageDiv.setAttribute('hidden', '');
        ajaxErrorMessageDiv.style.display = 'none';
    }

    function showError(message) {
        if (!ajaxErrorMessageDiv) return;
        if (window.CyberAlert && window.CyberAlert.show) {
            window.CyberAlert.show(ajaxErrorMessageDiv, message, 'error');
            return;
        }
        ajaxErrorMessageDiv.textContent = message;
        ajaxErrorMessageDiv.classList.remove('is-hidden');
        ajaxErrorMessageDiv.removeAttribute('hidden');
        ajaxErrorMessageDiv.style.display = 'flex';
    }

    if (copyBtn) {
        copyBtn.addEventListener('click', function () {
            if (!outputText.value) return;
            const done = function () {
                const old = copyBtn.innerHTML;
                copyBtn.innerHTML = '<i class="fas fa-check" aria-hidden="true"></i> <span>Copied!</span>';
                setTimeout(function () {
                    copyBtn.innerHTML = old || '<i class="fas fa-copy" aria-hidden="true"></i> <span>Copy output</span>';
                }, 2000);
            };
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(outputText.value).then(done).catch(function () {
                    outputText.select();
                    document.execCommand('copy');
                    done();
                });
            } else {
                outputText.select();
                document.execCommand('copy');
                done();
            }
        });
    }

    updateUIMode(operationInput.value || 'encrypt');
});
