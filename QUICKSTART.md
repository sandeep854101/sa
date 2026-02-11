# 🚀 Quick Start Guide

## ✅ Backend Server is Already Running!

The backend server is currently running on **http://localhost:3001**

## 🎯 What to Do Next

Your frontend development server should already be running on **http://localhost:5174**

If not, start it with:
```bash
npm run dev
```

## 📝 How to Use the Application

1. **Open your browser** → http://localhost:5174

2. **Enter an Execution ID** in the input field
   - Example: `d4cb3d26-e740-4fda-872c-02690d19a9ad`

3. **Click "Load & Edit Document"**
   - The backend will fetch the document
   - Convert it to editable HTML
   - Display it in the editor

4. **Edit the document** directly in the browser
   - Click anywhere in the content to edit
   - Format text with headings, bold, italic

5. **Save your changes**
   - Click the "💾 Save Edits" button

6. **Download the edited document**
   - Click "📄 Download DOCX" for a Word document
   - Click "📑 Download PDF" for a PDF file

## 🛑 To Stop the Servers

**Backend:**
- Press `Ctrl+C` in the terminal running the backend

**Frontend:**
- Press `Ctrl+C` in the terminal running Vite

## 🔄 To Restart Everything

```bash
# Terminal 1 - Backend
cd server
npm start

# Terminal 2 - Frontend
npm run dev
```

## 💡 Troubleshooting

### Backend not responding?
```bash
cd server
npm start
```

### Frontend not loading?
```bash
npm run dev
```

### Port already in use?
```bash
# Windows - Kill process on port 3001
netstat -ano | findstr :3001
taskkill /PID <PID> /F

# Then restart the server
cd server
npm start
```

## ✨ You're All Set!

Both servers are running and ready to use. Open http://localhost:5174 in your browser and start editing documents!
