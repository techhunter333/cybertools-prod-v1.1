document.addEventListener('DOMContentLoaded', () => {
    const fileInput = document.getElementById('fileInput');
    const uploadBtn = document.getElementById('upload-btn');
    const statusText = document.getElementById('status-text');
    const progressBar = document.getElementById('progress-bar');
    const progressContainer = document.getElementById('progress-container');
    const resultArea = document.getElementById('result-area');
    const shareLinkInput = document.getElementById('share-link');
    const copyBtn = document.getElementById('copy-btn');
    
    // [NEW] Access Control Inputs
    const accessPasswordInput = document.getElementById('access_password');
    const allowedEmailInput = document.getElementById('allowed_email');

    if(fileInput) {
        fileInput.addEventListener('change', () => {
            if(fileInput.files.length > 0) {
                document.getElementById('file-label').textContent = fileInput.files[0].name;
            }
        });

        document.getElementById('upload-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            if(!fileInput.files.length) return alert("Select a file");

            const file = fileInput.files[0];

            if (file.size > 100 * 1024 * 1024) {
                alert("File too large! Max size is 100MB.");
                return;
            }
            
            const accessPassword = accessPasswordInput.value;
            const allowedEmail = allowedEmailInput.value;

            progressContainer.style.display = 'block';
            progressBar.style.width = '0%';
            // Keep success panel hidden until upload finishes
            resultArea.classList.add('is-hidden');
            resultArea.classList.remove('is-visible');
            resultArea.hidden = true;
            resultArea.setAttribute('aria-hidden', 'true');
            resultArea.style.display = 'none';
            shareLinkInput.value = '';
            uploadBtn.disabled = true;

            try {
                // 1. Generate Key
                statusText.textContent = "Generating Key...";
                const key = await window.crypto.subtle.generateKey(
                    { name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]
                );

                // 2. Encrypt File
                statusText.textContent = "Encrypting...";
                const iv = window.crypto.getRandomValues(new Uint8Array(12));
                const fileData = await file.arrayBuffer();
                
                const encryptedData = await window.crypto.subtle.encrypt(
                    { name: "AES-GCM", iv: iv }, key, fileData
                );

                // 3. Prepare Upload
                const blob = new Blob([iv, encryptedData], { type: 'application/octet-stream' });
                const formData = new FormData();
                formData.append('file', blob);
                formData.append('filename', file.name);
                
                // [NEW] Add Access Controls to Form Data
                if(accessPassword) formData.append('access_password', accessPassword);
                if(allowedEmail) formData.append('allowed_email', allowedEmail);

                // 4. Upload
                statusText.textContent = "Uploading...";
                const response = await fetch('api/upload', {
                    method: 'POST',
                    body: formData
                });
                
                const data = await response.json();
                if(!response.ok) throw new Error(data.error);

                // 5. Generate Link
                const exportedKey = await window.crypto.subtle.exportKey("jwk", key);
                const keyString = btoa(JSON.stringify(exportedKey));
                
                const link = `${window.location.origin}/file-share/download/${data.file_id}#${keyString}`;
                
                shareLinkInput.value = link;
                resultArea.classList.remove('is-hidden');
                resultArea.classList.add('is-visible');
                resultArea.hidden = false;
                resultArea.removeAttribute('aria-hidden');
                resultArea.style.display = 'flex';
                progressBar.style.width = '100%';
                statusText.textContent = "Upload Complete!";

            } catch (error) {
                alert("Error: " + error.message);
                progressContainer.style.display = 'none';
                resultArea.classList.add('is-hidden');
                resultArea.classList.remove('is-visible');
                resultArea.hidden = true;
                resultArea.setAttribute('aria-hidden', 'true');
                resultArea.style.display = 'none';
            } finally {
                uploadBtn.disabled = false;
            }
        });
        
        if(copyBtn) {
            copyBtn.addEventListener('click', () => {
                navigator.clipboard.writeText(shareLinkInput.value);
                const originalText = copyBtn.textContent;
                copyBtn.textContent = "Copied!";
                setTimeout(() => copyBtn.textContent = originalText, 1500);
            });
        }
    }
});