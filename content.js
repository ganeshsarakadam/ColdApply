// Content Script

// HTML Template
const UI_TEMPLATE = `
<style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap');
    
    :host {
        all: initial;
        font-family: 'Inter', sans-serif;
        z-index: 99999;
    }

    .overlay-container {
        position: fixed;
        bottom: 20px;
        right: 20px;
        z-index: 99999;
        display: flex;
        flex-direction: column;
        align-items: flex-end;
    }

    .badge {
        width: 50px;
        height: 50px;
        background-color: transparent;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: transform 0.2s;
        border: none;
        padding: 0;
    }

    .badge:hover {
        transform: scale(1.05);
    }

    .form-card {
        width: 350px;
        background: white;
        border-radius: 12px;
        padding: 20px;
        box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
        margin-bottom: 16px;
        display: none;
        border: 1px solid #e2e8f0;
        color: #0f172a;
    }

    .form-card.visible {
        display: block;
        animation: slideIn 0.2s ease-out;
    }

    @keyframes slideIn {
        from { opacity: 0; transform: translateY(10px); }
        to { opacity: 1; transform: translateY(0); }
    }

    h2 {
        margin: 0 0 16px 0;
        font-size: 18px;
        font-weight: 600;
    }

    .input-group {
        margin-bottom: 16px;
    }

    label {
        display: block;
        font-size: 14px;
        font-weight: 500;
        margin-bottom: 6px;
        color: #64748b;
    }

    input[type="file"], textarea {
        width: 100%;
        padding: 8px;
        border: 1px solid #cbd5e1;
        border-radius: 6px;
        box-sizing: border-box;
        font-size: 14px;
    }

    textarea {
        min-height: 80px;
        resize: vertical;
    }

    .btn {
        width: 100%;
        padding: 10px;
        border-radius: 6px;
        border: none;
        font-weight: 500;
        cursor: pointer;
        font-size: 14px;
        transition: background 0.2s;
    }

    .btn-primary {
        background: #0f172a;
        color: white;
    }

    .btn-primary:hover {
        background: #1e293b;
    }

    .btn-outline {
        background: transparent;
        border: 1px solid #e2e8f0;
        color: #0f172a;
        margin-bottom: 8px;
    }

    .btn-outline:hover {
        background: #f8fafc;
    }

    .close-btn {
        position: absolute;
        top: 12px;
        right: 12px;
        background: transparent;
        border: none;
        cursor: pointer;
        color: #94a3b8;
        padding: 4px;
        border-radius: 4px;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .close-btn:hover {
        background: #f1f5f9;
        color: #64748b;
    }

    #status {
        margin-top: 12px;
        font-size: 13px;
        text-align: center;
        min-height: 20px;
    }

    .status-success { color: #10b981; }
    .status-error { color: #ef4444; }
</style>

<div class="overlay-container">
    <div class="form-card" id="formCard">
        <button class="close-btn" id="closeBtn">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>
        <h2>Cold Apply</h2>
        
        <div class="input-group" style="margin-top: 20px;">
            <label>Company Name</label>
            <input type="text" id="company" placeholder="e.g. Google">
        </div>

        <div class="input-group">
            <label>Resume</label>
            <input type="file" id="resume" accept=".pdf,.docx,.doc">
        </div>

        <div class="input-group">
            <label>Job Description</label>
            <textarea id="jd" placeholder="Paste JD here..."></textarea>
        </div>

        <button id="uploadBtn" class="btn btn-primary">Upload to Drive</button>
        <div id="status"></div>
    </div>

    <button class="badge" id="toggleBtn">
        <img src="${chrome.runtime.getURL('assets/ColdApply.png')}" alt="Open" style="width: 100%; height: 100%; object-fit: contain; border-radius: 12px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);">
    </button>
</div>
`;

// Initialize Shadow DOM
const host = document.createElement('div');
host.id = 'cold-apply-host';
document.body.appendChild(host);
const shadow = host.attachShadow({ mode: 'open' });
shadow.innerHTML = UI_TEMPLATE;

// Elements
const toggleBtn = shadow.getElementById('toggleBtn');
const formCard = shadow.getElementById('formCard');
const closeBtn = shadow.getElementById('closeBtn');
const uploadBtn = shadow.getElementById('uploadBtn');
const companyInput = shadow.getElementById('company');
const resumeInput = shadow.getElementById('resume');
const jdInput = shadow.getElementById('jd');
const statusDiv = shadow.getElementById('status');

// Toggle Form
toggleBtn.addEventListener('click', () => {
    formCard.classList.toggle('visible');
});

// Close Form
closeBtn.addEventListener('click', () => {
    formCard.classList.remove('visible');
});

// Smart Selection Logic
let activeInput = null;

// Track which input is focused inside Shadow DOM
companyInput.addEventListener('focus', () => activeInput = companyInput);
jdInput.addEventListener('focus', () => activeInput = jdInput);

// Clear active input on blur (optional, but good for safety)
// companyInput.addEventListener('blur', () => activeInput = null);
// jdInput.addEventListener('blur', () => activeInput = null);

document.addEventListener('selectionchange', () => {
    if (!activeInput || !formCard.classList.contains('visible')) return;

    const selection = window.getSelection().toString().trim();
    if (selection) {
        activeInput.value = selection;
    }
});

// Upload Logic
uploadBtn.addEventListener('click', async () => {
    const companyName = companyInput.value.trim();
    const resumeFile = resumeInput.files[0];
    const jdText = jdInput.value.trim();

    if (!companyName) {
        showStatus('Please enter Company Name.', 'error');
        return;
    }

    if (!resumeFile && !jdText) {
        showStatus('Provide a resume or JD.', 'error');
        return;
    }

    showStatus('Uploading...', 'normal');
    uploadBtn.disabled = true;

    try {
        // Prepare data
        const data = {
            companyName,
            jdText
        };

        if (resumeFile) {
            data.resume = {
                name: resumeFile.name,
                type: resumeFile.type,
                content: await fileToBase64(resumeFile)
            };
        }

        // Send to Background
        chrome.runtime.sendMessage({ type: 'UPLOAD', data }, (response) => {
            uploadBtn.disabled = false;
            if (response && response.success) {
                showStatus('Upload Complete!', 'success');
                setTimeout(() => {
                    formCard.classList.remove('visible');
                }, 2000);
            } else {
                showStatus('Error: ' + (response ? response.error : 'Unknown'), 'error');
            }
        });

    } catch (error) {
        console.error(error);
        uploadBtn.disabled = false;
        showStatus('Error preparing upload.', 'error');
    }
});

function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result.split(',')[1]); // Remove data:type/xxx;base64,
        reader.onerror = error => reject(error);
    });
}

function showStatus(msg, type) {
    statusDiv.textContent = msg;
    statusDiv.className = type === 'success' ? 'status-success' : (type === 'error' ? 'status-error' : '');
    if (type !== 'normal') {
        setTimeout(() => { statusDiv.textContent = ''; }, 3000);
    }
}
