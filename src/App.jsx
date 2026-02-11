import React, { useState, useRef } from 'react';
import mammoth from 'mammoth';
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx';
import { saveAs } from 'file-saver';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

const App = () => {
  const [executionId, setExecutionId] = useState('');
  const [status, setStatus] = useState('idle');
  const [editableContent, setEditableContent] = useState('');
  const [documentInfo, setDocumentInfo] = useState(null);
  const [isEditing, setIsEditing] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [documentUrl, setDocumentUrl] = useState('');
  const editorRef = useRef(null);
  const fileInputRef = useRef(null);

  // ============================================
  // STEP 1: Fetch document using execution ID (via Backend)
  // ============================================
  const fetchDocument = async () => {
    try {
      setStatus('loading');
      setErrorMessage('');
      
      console.log('Fetching document via backend server...');
      
      // Call backend API to fetch document info
      const response = await fetch('http://localhost:3001/api/fetch-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ execution_id: executionId })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to fetch document');
      }
      
      const data = await response.json();
      console.log('Received draft data:', data);
      
      // Store original document info
      setDocumentInfo({
        draftId: data.draft_id,
        originalUrl: data.document_url,
        rulesetHash: data.ruleset_hash
      });
      
      setDocumentUrl(data.document_url);
      
      // Auto-convert using backend (no CORS issues!)
      await convertViaBackend(data.document_url, data.draft_id);
      
    } catch (error) {
      console.error('Fetch document error:', error);
      setErrorMessage(error.message);
      setStatus('error');
    }
  };

  // ============================================
  // STEP 2: Convert via Backend (No CORS Issues!)
  // ============================================
  const convertViaBackend = async (documentUrl, draftId) => {
    try {
      setStatus('converting');
      setErrorMessage('');
      
      console.log('Converting document via backend server...');
      
      // Call backend API to convert DOCX to HTML
      const response = await fetch('http://localhost:3001/api/convert-to-html', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          document_url: documentUrl,
          draft_id: draftId
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to convert document');
      }
      
      const data = await response.json();
      console.log('Conversion successful! HTML length:', data.html.length);
      
      if (data.warnings && data.warnings.length > 0) {
        console.warn('Conversion warnings:', data.warnings);
      }
      
      // Set the editable HTML content
      setEditableContent(data.html);
      setStatus('editable-ready');
      
    } catch (error) {
      console.error('Backend conversion error:', error);
      setErrorMessage(`Conversion failed: ${error.message}`);
      setStatus('conversion-error');
    }
  };

  // ============================================
  // STEP 2A: Retry conversion if needed
  // ============================================
  const retryConversion = async () => {
    if (documentUrl && documentInfo) {
      await convertViaBackend(documentUrl, documentInfo.draftId);
    }
  };
  
  // ============================================
  // STEP 2B: Handle manual file upload
  // ============================================
  const handleFileUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    
    try {
      setStatus('converting');
      setErrorMessage('');
      console.log('Converting uploaded file...');
      
      const arrayBuffer = await file.arrayBuffer();
      await convertBufferToHtml(arrayBuffer);
      
    } catch (error) {
      console.error('File upload error:', error);
      setErrorMessage(`Upload failed: ${error.message}`);
      setStatus('conversion-error');
    }
  };
  
  // ============================================
  // STEP 2C: Convert ArrayBuffer to HTML
  // ============================================
  const convertBufferToHtml = async (arrayBuffer) => {
    try {
      console.log('Array buffer size:', arrayBuffer.byteLength, 'bytes');

      // Convert DOCX to HTML using Mammoth.js
      console.log('Converting DOCX to HTML with Mammoth...');
      const result = await mammoth.convertToHtml(
        { arrayBuffer },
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

      console.log('Conversion successful!');
      console.log('HTML length:', result.value.length);
      
      if (result.messages && result.messages.length > 0) {
        console.warn('Mammoth conversion warnings:', result.messages);
      }

      // Set the editable HTML content
      setEditableContent(result.value);
      setStatus('editable-ready');
      
    } catch (error) {
      console.error('Conversion error:', error);
      setErrorMessage(`Conversion failed: ${error.message}`);
      setStatus('conversion-error');
      throw error;
    }
  };

  // ============================================
  // STEP 3: Save edited content (Internal state)
  // ============================================
  const saveEdits = () => {
    // Get the current edited HTML
    const currentContent = editorRef.current?.innerHTML;
    setEditableContent(currentContent);
    
    // You could also auto-save to localStorage
    localStorage.setItem(`draft_${documentInfo?.draftId}`, currentContent);
    
    setStatus('saved');
    setTimeout(() => setStatus('editable-ready'), 2000);
  };

  // ============================================
  // STEP 4: Download as DOCX (after editing)
  // ============================================
  const downloadAsDocx = async () => {
    try {
      setStatus('exporting');
      
      // Get the current edited content
      const editedHtml = editorRef.current?.innerHTML || editableContent;
      
      // Parse HTML and convert to DOCX format
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = editedHtml;
      
      const paragraphs = [];
      
      // Convert HTML nodes to DOCX paragraphs
      tempDiv.childNodes.forEach(node => {
        if (node.nodeType === Node.TEXT_NODE && node.textContent.trim()) {
          paragraphs.push(new Paragraph({
            children: [new TextRun(node.textContent)]
          }));
        } else if (node.nodeType === Node.ELEMENT_NODE) {
          const tag = node.tagName.toLowerCase();
          const text = node.innerText || node.textContent;
          
          if (!text.trim()) return;
          
          // Handle different HTML tags
          const textRun = new TextRun({
            text: text,
            bold: node.querySelector('strong, b') ? true : false,
            italics: node.querySelector('em, i') ? true : false,
            underline: node.querySelector('u') ? {} : null,
            size: tag === 'h1' ? 32 : tag === 'h2' ? 28 : tag === 'h3' ? 24 : 22
          });
          
          if (tag === 'h1') {
            paragraphs.push(new Paragraph({
              children: [textRun],
              heading: HeadingLevel.HEADING_1
            }));
          } else if (tag === 'h2') {
            paragraphs.push(new Paragraph({
              children: [textRun],
              heading: HeadingLevel.HEADING_2
            }));
          } else if (tag === 'h3') {
            paragraphs.push(new Paragraph({
              children: [textRun],
              heading: HeadingLevel.HEADING_3
            }));
          } else {
            paragraphs.push(new Paragraph({
              children: [textRun],
              spacing: { after: 200 }
            }));
          }
        }
      });

      // Create new DOCX document
      const doc = new Document({
        sections: [{
          properties: {},
          children: paragraphs
        }]
      });

      // Generate and download
      const blob = await Packer.toBlob(doc);
      saveAs(blob, `edited-document-${documentInfo?.draftId || 'final'}.docx`);
      
      setStatus('exported');
      setTimeout(() => setStatus('editable-ready'), 2000);
      
    } catch (error) {
      console.error('DOCX export error:', error);
      setStatus('export-error');
    }
  };

  // ============================================
  // STEP 5: Download as PDF (after editing)
  // ============================================
  const downloadAsPdf = async () => {
    try {
      setStatus('exporting');
      
      const element = editorRef.current;
      if (!element) return;
      
      // Capture the edited content
      const canvas = await html2canvas(element, {
        scale: 2,
        backgroundColor: '#ffffff',
        logging: false
      });
      
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'px',
        format: 'a4'
      });
      
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = canvas.width;
      const imgHeight = canvas.height;
      const ratio = Math.min(pdfWidth / imgWidth, pdfHeight / imgHeight);
      
      const width = imgWidth * ratio;
      const height = imgHeight * ratio;
      
      pdf.addImage(imgData, 'PNG', 0, 0, width, height);
      pdf.save(`edited-document-${documentInfo?.draftId || 'final'}.pdf`);
      
      setStatus('exported');
      setTimeout(() => setStatus('editable-ready'), 2000);
      
    } catch (error) {
      console.error('PDF export error:', error);
      setStatus('export-error');
    }
  };

  // ============================================
  // Reset editor for new document
  // ============================================
  const resetEditor = () => {
    setEditableContent('');
    setDocumentInfo(null);
    setExecutionId('');
    setDocumentUrl('');
    setStatus('idle');
    setErrorMessage('');
  };

  return (
    <div className="paperbird-editor">
      {/* Header */}
      <div className="editor-header">
        <h1>Paperbird Document Editor</h1>
        <div className="document-status">
          {status === 'editable-ready' && (
            <span className="badge success">
              ✨ Ready for Editing
            </span>
          )}
        </div>
      </div>

      {/* Execution ID Input Section */}
      <div className="execution-section">
        <div className="input-group">
          <input
            type="text"
            placeholder="Enter Execution ID (e.g., 96bb063e-fc52-4ba3-8445-bbcfbea58399)"
            value={executionId}
            onChange={(e) => setExecutionId(e.target.value)}
            disabled={status === 'loading' || status === 'converting'}
          />
          
          {!documentInfo ? (
            <button 
              onClick={fetchDocument}
              disabled={!executionId || status === 'loading' || status === 'converting'}
              className="btn-primary"
            >
              {status === 'loading' ? 'Fetching...' : 
               status === 'converting' ? 'Converting...' : 
               '⚡ Load & Edit Document'}
            </button>
          ) : (
            <button onClick={resetEditor} className="btn-secondary">
              🔄 Load New Document
            </button>
          )}
        </div>

        {/* Document Info */}
        {documentInfo && (
          <div className="document-info">
            <p>📄 Draft ID: {documentInfo.draftId}</p>
            <p>🔄 Status: {status === 'editable-ready' ? 'Editable' : 'Document Ready'}</p>
          </div>
        )}
      </div>

      {/* Loading/Converting Status */}
      {(status === 'loading' || status === 'converting') && (
        <div className="loading-status">
          <div className="loading-spinner"></div>
          <h3>
            {status === 'loading' ? 'Fetching Your Document...' : 'Preparing the Editor...'}
          </h3>
          <p>Please wait, this may take a few moments.</p>
        </div>
      )}

      {/* Editor Section - Only shows when document is converted */}
      {editableContent && (
        <div className="editor-section">
          <div className="editor-toolbar">
            <div className="toolbar-group">
              <button onClick={saveEdits} className="btn-save">
                💾 Save Changes
              </button>
              <button onClick={downloadAsDocx} className="btn-docx">
                📄 Export to DOCX
              </button>
              <button onClick={downloadAsPdf} className="btn-pdf">
                📑 Export to PDF
              </button>
            </div>
            <span className="edit-indicator">
              ✏️ You are editing the document
            </span>
          </div>

          {/* Editable Content Area */}
          <div
            ref={editorRef}
            className="editable-content"
            contentEditable={true}
            suppressContentEditableWarning={true}
            dangerouslySetInnerHTML={{ __html: editableContent }}
            onInput={(e) => {
              // Auto-save to state while typing
              setEditableContent(e.currentTarget.innerHTML);
            }}
          />

          <div className="editor-footer">
            <p className="hint">
              <strong>Pro tip:</strong> You can edit text directly, format with 
              bold, italic, headings, and tables. Click Save to keep changes.
            </p>
          </div>
        </div>
      )}

      {/* Error States */}
      {status === 'error' && (
        <div className="error-message">
          ❌ Failed to fetch document.
          {errorMessage && <div className="error-details">{errorMessage}</div>}
          <div className="error-help">
            <strong>Troubleshooting:</strong>
            <ul>
              <li>Make sure the backend server is running on port 3001</li>
              <li>Check your Execution ID is correct</li>
              <li>Verify your internet connection</li>
            </ul>
            <p>Start backend: <code>cd server && npm start</code></p>
          </div>
        </div>
      )}
      
      {status === 'conversion-error' && (
        <div className="error-message">
          ❌ Failed to convert document to editable format.
          {errorMessage && <div className="error-details">{errorMessage}</div>}
          <div className="error-help">
            <strong>Troubleshooting:</strong>
            <ul>
              <li>Ensure the backend server is running on port 3001</li>
              <li>Check if the document URL is valid and not expired</li>
              <li>Verify the DOCX file is not corrupted</li>
            </ul>
            <p>Start backend: <code>cd server && npm start</code></p>
            <button onClick={retryConversion} className="btn-secondary" style={{marginTop: '10px'}}>
               Try Again
            </button>
          </div>
        </div>
      )}
      
      {status === 'export-error' && (
        <div className="error-message">
          ❌ Failed to export document. Please try again.
          {errorMessage && <div className="error-details">{errorMessage}</div>}
        </div>
      )}

      <style>{`
        /* It's recommended to add this to your main CSS file (e.g., index.css): */
        /* @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&family=Roboto+Mono&display=swap'); */
        
        .paperbird-editor {
          max-width: 1200px;
          margin: 40px auto;
          padding: 30px;
          font-family: 'Poppins', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          background: #ffffff;
          border-radius: 24px;
          box-shadow: 0 10px 40px rgba(0, 0, 0, 0.08);
          padding: 40px 50px;
        }

        .editor-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 40px;
          position: relative;
        }

        .editor-header h1 {
          font-size: 2.5rem;
          font-weight: 700;
          color: #2c3e50;
        }

        .editor-header h1::after {
          content: '';
          position: absolute;
          bottom: -15px;
          left: 0;
          width: 50px;
          height: 4px;
          background: linear-gradient(90deg, #6a11cb, #2575fc);
          border-radius: 2px;
        }

        .execution-section {
          background: transparent;
          padding: 0;
          margin-bottom: 40px;
          box-shadow: none;
        }

        .input-group {
          display: flex;
          gap: 15px;
        }

        .input-group input {
          flex: 1;
          padding: 16px 20px;
          border: 1px solid #dfe4ea;
          border-radius: 12px;
          font-size: 16px;
          font-family: 'Roboto Mono', monospace;
          transition: all 0.3s ease;
          background: #f7f8fc;
        }

        .input-group input:focus {
          border-color: #2575fc;
          outline: none;
          box-shadow: 0 0 0 4px rgba(37, 117, 252, 0.15);
          background: #fff;
        }

        .btn-primary, .btn-secondary, .btn-save, .btn-docx, .btn-pdf {
          padding: 16px 28px;
          border: none;
          border-radius: 12px;
          font-weight: 600;
          font-size: 15px;
          cursor: pointer;
          transition: all 0.3s ease;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
        }

        .btn-primary {
          background: linear-gradient(45deg, #6a11cb 0%, #2575fc 100%);
          color: white;
          box-shadow: 0 4px 15px rgba(37, 117, 252, 0.3);
        }

        .btn-primary:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 6px 20px rgba(37, 117, 252, 0.4);
        }

        .btn-secondary {
          background: #e9ecef;
          color: #495057;
        }
        
        .btn-secondary:hover:not(:disabled) {
          background: #dee2e6;
        }

        .btn-save {
          background: #2ecc71;
          color: white;
        }

        .btn-docx {
          background: #3498db;
          color: white;
        }

        .btn-pdf {
          background: #e74c3c;
          color: white;
        }

        .document-info {
          background: white;
          padding: 15px 20px;
          border-radius: 12px;
          border-left: 4px solid #2575fc;
          font-size: 14px;
          margin-top: 20px;
          border: 1px solid #f1f3f5;
        }

        .loading-status {
          background: white;
          border-radius: 12px;
          padding: 50px 30px;
          margin: 40px 0;
          text-align: center;
        }

        .loading-spinner {
          width: 60px;
          height: 60px;
          border-radius: 50%;
          margin: 0 auto 25px;
          border: 4px solid rgba(37, 117, 252, 0.2);
          border-top-color: #2575fc;
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }

        .loading-status h3 {
          color: #2c3e50;
          margin-bottom: 10px;          
        }

        .loading-status p {
          color: #5f7d9c;
          font-size: 14px;
        }

        .editor-section {
          background: #f7f8fc;
          border-radius: 16px;
          border: 1px solid #dfe4ea;
          overflow: hidden;
          margin-top: 40px;
          transition: all 0.3s ease;
        }

        .editor-section:has(.editable-content:focus) {
          box-shadow: 0 0 0 4px rgba(37, 117, 252, 0.15);
          border-color: #2575fc;
        }

        .editor-toolbar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 15px 25px;
          background: #f1f3f5;
          border-bottom: 1px solid #dfe4ea;
        }

        .toolbar-group {
          display: flex;
          gap: 15px;
        }

        .edit-indicator {
          color: #2575fc;
          font-size: 14px;
          font-weight: 600;
        }

        .editable-content {
          min-height: 600px;
          max-height: 800px;
          overflow-y: auto;
          padding: 40px 50px;
          background: white;
          line-height: 1.7;
          font-size: 17px;
          color: #2c3e50;
        }

        .editable-content:focus {
          outline: none;
        }

        .editor-footer {
          padding: 20px 25px;
          background: #f1f3f5;
          border-top: 1px solid #dfe4ea;
          color: #495057;
          font-size: 14px;
          text-align: center;
        }

        .badge {
          padding: 6px 12px;
          border-radius: 20px;
          font-size: 13px;
          font-weight: 500;
        }

        .badge.success {
          background: #e6f9f0;
          color: #16a085;
          font-weight: 600;
        }

        .error-message {
          margin-top: 20px;
          padding: 20px 25px;
          background: #fff2f2;
          color: #c0392b;
          border-radius: 12px;
          border: 1px solid #ffcaca;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .error-details {
          margin-top: 10px;
          padding: 10px;
          background: rgba(192, 57, 43, 0.05);
          border-radius: 4px;
          font-family: monospace;
          font-size: 13px;
          word-break: break-word;
        }

        .error-help {
          margin-top: 12px;
          font-size: 14px;
          color: #d35400;
        }

        .error-help ul {
          margin: 8px 0;
          padding-left: 20px;
        }

        .error-help li {
          margin: 4px 0;
        }

        button:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        /* Editable content styles */
        .editable-content h1 { font-size: 28px; margin-bottom: 16px; }
        .editable-content h2 { font-size: 24px; margin-bottom: 14px; }
        .editable-content h3 { font-size: 20px; margin-bottom: 12px; }
        .editable-content p { margin-bottom: 16px; }
        .editable-content table { border-collapse: collapse; width: 100%; margin: 24px 0; }
        .editable-content td, .editable-content th { border: 1px solid #dfe4ea; padding: 12px; }
      `}</style>
    </div>
  );
};

export default App;