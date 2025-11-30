// Background Service Worker

const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbxOsv94SxJwQa3Ije0uTsGJS8c0j7leIDVQf1ACC17YzHNS61CfyHI9DkX_bg-uqtbwow/exec"
// Background Service Worker
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === 'UPLOAD') {
        handleUpload(request.data).then(sendResponse).catch((error) => {
            sendResponse({ success: false, error: error.message });
        });
        return true;
    }
    if (request.type === 'GET_TOKEN') {
        getAuthToken().then(token => sendResponse({ success: true, token })).catch(error => {
            sendResponse({ success: false, error: error.message });
        });
        return true;
    }
});

async function handleUpload(data) {
    try {
        const token = await getAuthToken();
        const folderId = await findFolder(token, 'Applications');

        if (!folderId) {
            throw new Error('Folder "Applications" not found in your Drive.');
        }

        // We use an array of promises to upload Resume and JD in parallel
        const uploadPromises = [];

        // 1. Prepare Resume Upload
        if (data.resume) {
            const extension = data.resume.name.split('.').pop();
            data.resume.name = `${data.companyName}-Resume.${extension}`;

            // We append a "tag" to the result so we know which ID is the resume
            uploadPromises.push(
                uploadFile(token, data.resume, folderId)
                    .then(response => ({ type: 'resume', id: response.id }))
            );
        }

        // 2. Prepare JD Upload
        if (data.jdText) {
            const jdFile = {
                name: `${data.companyName}-JD.txt`,
                type: 'text/plain',
                content: btoa(unescape(encodeURIComponent(data.jdText)))
            };

            // Tag this result as 'jd'
            uploadPromises.push(
                uploadFile(token, jdFile, folderId)
                    .then(response => ({ type: 'jd', id: response.id }))
            );
        }

        // 3. Wait for both uploads to finish
        const results = await Promise.all(uploadPromises);

        // 4. Extract IDs from results
        const resumeResult = results.find(r => r.type === 'resume');
        const jdResult = results.find(r => r.type === 'jd');

        const resumeId = resumeResult ? resumeResult.id : null;
        const jdId = jdResult ? jdResult.id : null;

        // 5. TRIGGER APPS SCRIPT (The "Push")
        if (resumeId && jdId) {
            console.log("Files uploaded. Triggering Apps Script...");

            fetch(APPS_SCRIPT_URL, {
                method: "POST",
                headers: { "Content-Type": "text/plain;charset=utf-8" },
                mode: 'no-cors', // Uncomment if you get CORS errors
                body: JSON.stringify({
                    resumeId: resumeId,
                    jdId: jdId,
                    companyName: data.companyName
                })
            });
        }

        return { success: true };

    } catch (error) {
        console.error('Upload failed:', error);
        throw error;
    }
}

// ... Keep getAuthToken, findFolder, and uploadFile exactly as they were ...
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

async function findFolder(token, folderName) {
    const query = `name = '${folderName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
    const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name)`;

    const response = await fetch(url, {
        headers: { 'Authorization': `Bearer ${token}` }
    });

    if (!response.ok) throw new Error(`Search Error: ${response.status}`);
    const data = await response.json();
    return data.files && data.files.length > 0 ? data.files[0].id : null;
}

async function uploadFile(token, fileData, folderId) {
    const metadata = {
        name: fileData.name,
        parents: [folderId]
    };

    const form = new FormData();
    form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));

    const byteCharacters = atob(fileData.content);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const blob = new Blob([byteArray], { type: fileData.type });

    form.append('file', blob);

    const response = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: form
    });

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Drive API Error: ${response.status} ${errorText}`);
    }

    return await response.json();
}