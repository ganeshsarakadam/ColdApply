# Cold Apply Chrome Extension

Cold Apply is a Chrome extension designed to streamline the job application process. It allows users to easily upload their resume and job description (JD) to a specific Google Drive folder and triggers a Google Apps Script to process the application (e.g., sending an email).

## Features

- **Smart Selection**: Automatically grabs selected text from the active tab to populate the Job Description field.
- **Google Drive Integration**: Uploads Resume (PDF/Doc) and Job Description (Text) to a "Applications" folder in your Google Drive.
- **Automated Workflow**: Triggers a Google Apps Script webhook after a successful upload to perform further actions.
- **User-Friendly UI**: Clean, overlay interface with auto-close functionality.

## Setup

1.  **Clone the repository**:
    ```bash
    git clone <repository-url>
    ```
2.  **Configuration**:
    - Copy `config.sample.js` to `config.js`.
    - Open `config.js` and replace the placeholder with your Google Apps Script Web App URL.
    - *Note: `config.js` is gitignored to keep your script URL private.*
3.  **Install in Chrome**:
    - Open Chrome and navigate to `chrome://extensions`.
    - Enable "Developer mode" in the top right.
    - Click "Load unpacked".
    - Select the directory containing this extension.

## Usage

1.  Navigate to a job posting.
2.  Select the job description text on the page.
3.  Click the "Cold Apply" floating icon (or extension icon).
4.  The "Job Description" field will be auto-populated with your selection.
5.  Enter the "Company Name".
6.  Select your Resume file.
7.  Click "Upload to Drive".
8.  Wait for the "Upload Complete!" message.

## Architecture

- **Manifest V3**: Uses the latest Chrome Extension manifest version.
- **Service Worker (`background.js`)**: Handles Google Drive API authentication and file uploads.
- **Content Script (`content.js`)**: Injects the UI into the webpage and handles user interactions.
- **Google Apps Script**: (External) Receives the webhook trigger to process the application.

## Secrets Management

- **`config.js`**: Contains the `APPS_SCRIPT_URL`. This file is ignored by git.
- **`manifest.json`**: Contains the `client_id` for OAuth. Note that in Chrome Extensions, the `client_id` is publicly visible in the installed extension, but for development, you may want to keep your own ID if you fork this project.
