document.addEventListener('DOMContentLoaded', () => {
    const resumeInput = document.getElementById('resume');
    const jdInput = document.getElementById('jd');
    const grabBtn = document.getElementById('grabSelection');
    const uploadBtn = document.getElementById('upload');
    const statusDiv = document.getElementById('status');

    // Grab Selection Logic
    grabBtn.addEventListener('click', async () => {
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (!tab) {
                showStatus('No active tab found', 'error');
                return;
            }

            const results = await chrome.scripting.executeScript({
                target: { tabId: tab.id },
                func: () => window.getSelection().toString()
            });

            if (results && results[0] && results[0].result) {
                jdInput.value = results[0].result;
                showStatus('Text grabbed successfully', 'success');
            } else {
                showStatus('No text selected on the page', 'error');
            }
        } catch (error) {
            console.error('Selection Error:', error);
            showStatus('Failed to grab selection: ' + error.message, 'error');
        }
    });

    // Upload Logic
    uploadBtn.addEventListener('click', async () => {
        const resumeFile = resumeInput.files[0];
        const jdText = jdInput.value.trim();

        if (!resumeFile && !jdText) {
            showStatus('Please provide a resume or JD', 'error');
            return;
        }

        showStatus('Searching for "Applications" folder...', 'normal');
        uploadBtn.disabled = true;

        try {
            const token = await getAuthToken();

            // Find "Applications" folder
            const folderId = await findFolder(token, 'Applications');
            if (!folderId) {
                throw new Error('Folder "Applications" not found in your Drive.');
            }

            showStatus('Uploading...', 'normal');

            const uploads = [];

            if (resumeFile) {
                uploads.push(uploadFile(token, resumeFile, folderId));
            }

            if (jdText) {
                const jdBlob = new Blob([jdText], { type: 'text/plain' });
                const jdFile = new File([jdBlob], `Job_Description_${new Date().toISOString().split('T')[0]}.txt`, { type: 'text/plain' });
                uploads.push(uploadFile(token, jdFile, folderId));
            }

            await Promise.all(uploads);
            showStatus('Upload Complete!', 'success');

            // Clear inputs if needed, or keep them
            // resumeInput.value = ''; 
            // jdInput.value = '';

        } catch (error) {
            console.error('Upload Error:', error);
            showStatus('Upload Failed: ' + error.message, 'error');
        } finally {
            uploadBtn.disabled = false;
        }
    });

    async function findFolder(token, folderName) {
        const query = `name = '${folderName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
        const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name)`;

        const response = await fetch(url, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (!response.ok) {
            throw new Error(`Search Error: ${response.status}`);
        }

        const data = await response.json();
        if (data.files && data.files.length > 0) {
            return data.files[0].id;
        }
        return null;
    }

    function getAuthToken() {
        return new Promise((resolve, reject) => {
            chrome.identity.getAuthToken({ interactive: true }, (token) => {
                if (chrome.runtime.lastError) {
                    reject(chrome.runtime.lastError);
                } else {
                    resolve(token);
                }
            });
        });
    }

    async function uploadFile(token, file, folderId) {
        const metadata = {
            name: file.name,
            parents: [folderId]
        };

        const form = new FormData();
        form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
        form.append('file', file);

        const response = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`
            },
            body: form
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Drive API Error: ${response.status} ${errorText}`);
        }

        return await response.json();
    }

    function showStatus(message, type) {
        statusDiv.textContent = message;
        statusDiv.className = 'visible'; // Reset and show
        if (type === 'success') {
            statusDiv.classList.add('status-success');
        } else if (type === 'error') {
            statusDiv.classList.add('status-error');
        }

        if (type !== 'normal') {
            setTimeout(() => {
                statusDiv.className = ''; // Hide
            }, 5000);
        }
    }
});
