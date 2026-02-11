# Paperbird Backend Server

This is the backend server for the Paperbird Document Editor. It handles document fetching and DOCX-to-HTML conversion without CORS issues.

## Features

- ✅ Fetches documents from the Paperbird API
- ✅ Converts DOCX files to editable HTML format
- ✅ No CORS issues (server-side fetching)
- ✅ Handles Google Cloud Storage signed URLs
- ✅ Built with Express.js and Mammoth.js

## Setup Instructions

### 1. Install Dependencies

```bash
cd server
npm install
```

### 2. Start the Server

```bash
npm start
```

The server will start on **http://localhost:3001**

### 3. Development Mode (with auto-reload)

```bash
npm run dev
```

## API Endpoints

### POST /api/fetch-document
Fetches document information from the Paperbird API.

**Request Body:**
```json
{
  "execution_id": "96bb063e-fc52-4ba3-8445-bbcfbea58399"
}
```

**Response:**
```json
{
  "draft_id": "d4cb3d26-e740-4fda-872c-02690d19a9ad",
  "document_url": "https://storage.googleapis.com/...",
  "ruleset_hash": "f0ae1713b37b50e4b26f50b247a608cb...",
  "status": "COMPLETED"
}
```

### POST /api/convert-to-html
Converts a DOCX document to HTML format.

**Request Body:**
```json
{
  "document_url": "https://storage.googleapis.com/...",
  "draft_id": "d4cb3d26-e740-4fda-872c-02690d19a9ad"
}
```

**Response:**
```json
{
  "html": "<h1>Document Title</h1><p>Content...</p>",
  "warnings": []
}
```

### GET /api/health
Health check endpoint.

**Response:**
```json
{
  "status": "ok",
  "message": "Paperbird Backend Server is running",
  "cachedDocuments": 0
}
```

## Technology Stack

- **Express.js** - Web server framework
- **Mammoth.js** - DOCX to HTML conversion
- **node-fetch** - HTTP client for fetching documents
- **cors** - Enable CORS for frontend communication

## Troubleshooting

### Port 3001 already in use
```bash
# Windows
netstat -ano | findstr :3001
taskkill /PID <PID> /F

# Linux/Mac
lsof -ti:3001 | xargs kill -9
```

### Cannot connect to external API
Make sure you have internet connection and the API endpoint is accessible:
```bash
curl -X POST http://34.160.221.8/api/v1/drafts/final \
  -H "Content-Type: application/json" \
  -d '{"execution_id": "your-execution-id"}'
```

## Environment Variables (Optional)

You can create a `.env` file for configuration:

```env
PORT=3001
API_BASE_URL=http://34.160.221.8
```

## License

MIT
