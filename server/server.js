import express from 'express';
import cors from 'cors';
import fetch from 'node-fetch';
import mammoth from 'mammoth';
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx';

const app = express();
const PORT = 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Store document info temporarily (in production, use a database)
const documentCache = new Map();

// ============================================
// STEP 1: Fetch document from API and get signed URL
// ============================================
app.post('/api/fetch-document', async (req, res) => {
  try {
    const { execution_id } = req.body;
    
    if (!execution_id) {
      return res.status(400).json({ error: 'Execution ID is required' });
    }

    console.log('Fetching document for execution ID:', execution_id);

    // Call the external API to get document info
    const response = await fetch('http://34.160.221.8/api/v1/drafts/final', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ execution_id })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Failed to fetch draft: ${response.status} ${errorText}`);
    }

    const data = await response.json();
    console.log('Received document info:', data.draft_id);

    // Store in cache
    documentCache.set(data.draft_id, {
      documentUrl: data.document_url,
      rulesetHash: data.ruleset_hash,
      status: data.status
    });

    res.json({
      draft_id: data.draft_id,
      document_url: data.document_url,
      ruleset_hash: data.ruleset_hash,
      status: data.status
    });

  } catch (error) {
    console.error('Error fetching document:', error);
    res.status(500).json({ error: error.message });
  }
});

// ============================================
// STEP 2: Convert DOCX to HTML (Server-side, no CORS issues)
// ============================================
app.post('/api/convert-to-html', async (req, res) => {
  try {
    const { document_url, draft_id } = req.body;

    if (!document_url) {
      return res.status(400).json({ error: 'Document URL is required' });
    }

    console.log('Converting document to HTML...');
    console.log('Document URL:', document_url);

    // Fetch the DOCX file from Google Storage
    const docxResponse = await fetch(document_url);
    
    if (!docxResponse.ok) {
      throw new Error(`Failed to fetch DOCX: ${docxResponse.status}`);
    }

    // Get the buffer (not ArrayBuffer)
    const buffer = await docxResponse.buffer();
    console.log('Document size:', buffer.length, 'bytes');

    // Convert DOCX to HTML using Mammoth
    // In Node.js, mammoth expects a Buffer, not an ArrayBuffer
    const result = await mammoth.convertToHtml(
      { buffer: buffer },
      {
        styleMap: [
          "p[style-name='Heading 1'] => h1",
          "p[style-name='Heading 2'] => h2",
          "p[style-name='Heading 3'] => h3",
          "p[style-name='Normal'] => p",
          "r[style-name='Strong'] => strong",
          "r[style-name='Emphasis'] => em",
          "table => table.editable-table",
          "tr => tr",
          "td => td"
        ],
        convertImage: mammoth.images.imgElement(function(image) {
          return image.read('base64').then(function(imageBuffer) {
            return {
              src: `data:${image.contentType};base64,${imageBuffer}`
            };
          });
        })
      }
    );

    console.log('Conversion successful! HTML length:', result.value.length);

    if (result.messages && result.messages.length > 0) {
      console.warn('Mammoth warnings:', result.messages);
    }

    // Cache the HTML content
    if (draft_id && documentCache.has(draft_id)) {
      const cached = documentCache.get(draft_id);
      cached.htmlContent = result.value;
      documentCache.set(draft_id, cached);
    }

    res.json({
      html: result.value,
      warnings: result.messages || []
    });

  } catch (error) {
    console.error('Conversion error:', error);
    console.error('Error stack:', error.stack);
    res.status(500).json({ error: error.message });
  }
});

// ============================================
// STEP 3: Convert HTML back to DOCX for download
// ============================================
app.post('/api/convert-to-docx', async (req, res) => {
  try {
    const { html } = req.body;

    if (!html) {
      return res.status(400).json({ error: 'HTML content is required' });
    }

    console.log('Converting HTML to DOCX...');

    // For now, return the HTML - client will handle DOCX generation
    // In production, implement full HTML to DOCX conversion here
    res.json({
      message: 'Use client-side DOCX generation',
      html: html
    });

  } catch (error) {
    console.error('DOCX conversion error:', error);
    res.status(500).json({ error: error.message });
  }
});

// ============================================
// Health check endpoint
// ============================================
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    message: 'Paperbird Backend Server is running',
    cachedDocuments: documentCache.size
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════╗
║   Paperbird Backend Server                 ║
║   Running on http://localhost:${PORT}      ║
║                                            ║
║   Endpoints:                               ║
║   POST /api/fetch-document                 ║
║   POST /api/convert-to-html                ║
║   POST /api/convert-to-docx                ║
║   GET  /api/health                         ║
╚════════════════════════════════════════════╝
  `);
});
