# Paperbird Document Editor

A full-stack web application for fetching, editing, and exporting documents from the Paperbird API. Features real-time DOCX editing with export to DOCX and PDF formats.

## 🚀 Features

- ✅ **Fetch documents** using Execution ID from Paperbird API
- ✅ **Real-time editing** with WYSIWYG editor
- ✅ **DOCX to HTML conversion** (no CORS issues!)
- ✅ **Export to DOCX** after editing
- ✅ **Export to PDF** with formatting preserved
- ✅ **Backend server** handles document conversion
- ✅ **Clean, modern UI** with React + Vite

## 📦 Project Structure

```
sa/
├── server/              # Backend Express server
│   ├── server.js        # Main server file
│   ├── package.json     # Backend dependencies
│   └── README.md        # Backend documentation
├── src/                 # Frontend React app
│   ├── App.jsx          # Main application component
│   ├── main.jsx         # React entry point
│   └── ...
├── package.json         # Frontend dependencies
└── README.md            # This file
```

## 🛠️ Installation & Setup

### Prerequisites

- Node.js (v16 or higher)
- npm or yarn

### Step 1: Install Frontend Dependencies

```bash
npm install
```

### Step 2: Install Backend Dependencies

```bash
cd server
npm install
```

## 🚀 Running the Application

You need to run **BOTH** the backend and frontend servers:

### Terminal 1: Start Backend Server

```bash
cd server
npm start
```

Backend will run on **http://localhost:3001**

### Terminal 2: Start Frontend Development Server

```bash
npm run dev
```

Frontend will run on **http://localhost:5174** (or 5173)

## 📖 How to Use

1. **Open the app** in your browser (http://localhost:5174)
2. **Enter your Execution ID** (e.g., `96bb063e-fc52-4ba3-8445-bbcfbea58399`)
3. **Click "Load & Edit Document"**
   - Backend fetches the document
   - Converts DOCX to editable HTML
   - Displays in editor
4. **Edit the document** directly in the browser
5. **Click "Save Edits"** to preserve changes
6. **Download as DOCX or PDF** when finished

## 🏗️ Tech Stack

### Frontend
- **React** - UI framework
- **Vite** - Build tool and dev server
- **Mammoth.js** - DOCX parsing (client-side fallback)
- **docx** - DOCX generation
- **html2canvas** - HTML to canvas conversion
- **jsPDF** - PDF generation
- **file-saver** - File downloads

### Backend
- **Express.js** - Web server
- **Mammoth.js** - DOCX to HTML conversion
- **node-fetch** - HTTP requests
- **cors** - Cross-origin resource sharing

## 🔧 API Endpoints

### Backend API (localhost:3001)

#### POST `/api/fetch-document`
Fetch document info from Paperbird API

**Request:**
```json
{
  "execution_id": "96bb063e-fc52-4ba3-8445-bbcfbea58399"
}
```

#### POST `/api/convert-to-html`
Convert DOCX to HTML

**Request:**
```json
{
  "document_url": "https://storage.googleapis.com/...",
  "draft_id": "d4cb3d26-..."
}
```

#### GET `/api/health`
Health check

## 🐛 Troubleshooting

### "Failed to fetch document"
- Make sure the backend server is running (`cd server && npm start`)
- Check if port 3001 is available
- Verify your Execution ID is correct

### "Failed to convert document"
- Ensure backend is running on port 3001
- Check if the document URL is valid (not expired)
- Look at browser console (F12) for detailed errors

### Port already in use
```bash
# Windows
netstat -ano | findstr :3001
taskkill /PID <PID> /F

# Linux/Mac
lsof -ti:3001 | xargs kill -9
```

## 📝 Notes

### Why a Backend Server?

The backend server solves the **CORS issue** when fetching documents from Google Cloud Storage. Browsers block direct requests to Google Storage URLs from localhost, but a server-side proxy can fetch them without restrictions.

### Google Drive/Docs API (Future Enhancement)

If you want to integrate Google Drive API or Google Docs API:

1. Create a Google Cloud Project
2. Enable Google Drive API and/or Google Docs API
3. Create OAuth credentials
4. Add credentials to backend `.env` file
5. Implement OAuth flow in frontend

## 🔐 Environment Variables (Optional)

Create `server/.env`:

```env
PORT=3001
PAPERBIRD_API_URL=http://34.160.221.8
```

## 📄 License

MIT
