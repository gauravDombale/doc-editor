'use client';

import React, { useRef, useState } from 'react';
import { CKEditor } from '@ckeditor/ckeditor5-react';
import DecoupledEditor from '@ckeditor/ckeditor5-build-decoupled-document';
import mammoth from 'mammoth/mammoth.browser';

// Import CKEditor Lark theme CSS (client-only). This provides toolbar icons,
// dropdown styling and editor content CSS. These files live in the
// `@ckeditor/ckeditor5-theme-lark` package.
import '@ckeditor/ckeditor5-theme-lark/dist/index.css';
import '@ckeditor/ckeditor5-theme-lark/dist/index-editor.css';

export default function DocxEditor() {
  const [editorData, setEditorData] = useState('<p>Upload a .docx to edit</p>');
  const toolbarContainerRef = useRef(null);
  const editorRef = useRef(null);

  async function handleFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.convertToHtml({ arrayBuffer }, {
        convertImage: mammoth.images.inline(function(element) {
          return element.read('base64').then(function(imageBuffer) {
            return { src: 'data:' + element.contentType + ';base64,' + imageBuffer };
          });
        })
      });
      setEditorData(result.value);
    } catch (err) {
      console.error('Error converting .docx:', err);
      alert('Failed to convert .docx. See console for details.');
    }
  }

  function handleSaveHtml() {
    const blob = new Blob([editorData], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'document.html';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function handleSavePdf() {
    if (!editorRef.current) {
      alert('Editor not ready');
      return;
    }

    try {
      const editableEl = editorRef.current.ui.getEditableElement();
      if (!editableEl) {
        alert('No editor content to export');
        return;
      }

      // Clone editable content to avoid issues with caret/selection and toolbar
      const clone = editableEl.cloneNode(true);
      // Ensure clone is not contenteditable and style it for PDF
      clone.removeAttribute('contenteditable');
      clone.style.background = '#ffffff';
      clone.style.color = '#000';
      clone.style.padding = '20px';
      clone.style.boxSizing = 'border-box';
      clone.style.maxWidth = '800px';

      const wrapper = document.createElement('div');
      wrapper.style.width = '800px';
      wrapper.style.margin = '0 auto';
      // Insert a style block to force black text and white background for PDF
      const pdfStyle = document.createElement('style');
      pdfStyle.type = 'text/css';
      pdfStyle.appendChild(document.createTextNode(`
        /* Force readable PDF colors */
        .pdf-export * {
          color: #000 !important;
          background: transparent !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        .pdf-export {
          background: #fff !important;
          color: #000 !important;
        }
        .pdf-export a { color: #000 !important; }
        .pdf-export img { max-width: 100% !important; height: auto !important; }
      `));

      wrapper.className = 'pdf-export-wrapper';
      clone.classList.add('pdf-export');
      wrapper.appendChild(pdfStyle);
      wrapper.appendChild(clone);
      document.body.appendChild(wrapper);

      // Dynamically import html2pdf so it's only loaded in the browser
      const html2pdfModule = await import('html2pdf.js');
      const html2pdf = html2pdfModule.default || html2pdfModule;

      await html2pdf()
        .from(wrapper)
        .set({
          margin: 10,
          filename: 'document.pdf',
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
          html2canvas: { scale: 2, useCORS: true },
        })
        .save();

      wrapper.remove();
    } catch (err) {
      console.error('PDF export error', err);
      alert('Failed to create PDF: ' + (err && err.message ? err.message : String(err)));
    }
  }

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <label className="block mb-2 font-medium">Upload .docx</label>
          <input
            type="file"
            accept=".docx"
            onChange={handleFileChange}
            className="border rounded px-3 py-2 bg-black/40 text-white"
          />
        </div>
      </div>

      <div className="editor-shell bg-black/70 rounded p-4 border border-zinc-800">
        <div ref={toolbarContainerRef} className="mb-3" />
        <div className="border rounded bg-black">
          <CKEditor
            editor={DecoupledEditor}
            data={editorData}
            onReady={editor => {
              try {
                const toolbarEl = editor.ui.view.toolbar.element;
                // Mark this toolbar so CSS can target it if needed
                toolbarEl.classList.add('our-ck-toolbar');

                // Remove any other CKEditor toolbars that might have been left behind
                document.querySelectorAll('.ck-toolbar').forEach(el => {
                  if (el === toolbarEl) return;
                  if (el.parentElement) el.parentElement.removeChild(el);
                });

                // Append toolbar into our container if it's not already there
                if (toolbarContainerRef.current && toolbarEl.parentElement !== toolbarContainerRef.current) {
                  if (toolbarEl.parentElement) toolbarEl.parentElement.removeChild(toolbarEl);
                  toolbarContainerRef.current.appendChild(toolbarEl);
                }

                // Save editor instance for later use (paste/upload handlers)
                editorRef.current = editor;

                // Register a simple base64 upload adapter so the image button/tool works
                try {
                  const fileRepo = editor.plugins.get('FileRepository');
                  fileRepo.createUploadAdapter = (loader) => {
                    return {
                      upload() {
                        return loader.file.then(file => new Promise((resolve, reject) => {
                          const reader = new FileReader();
                          reader.onload = () => resolve({ default: reader.result });
                          reader.onerror = (err) => reject(err);
                          reader.readAsDataURL(file);
                        }));
                      },
                      abort() {
                        // no-op
                      }
                    };
                  };
                } catch (e) {
                  // FileRepository plugin may not be available — ignore
                }

                // Attach paste & drop handlers to the editable DOM element to support
                // pasting images from clipboard and dropping files into the editor.
                try {
                  const editableEl = editor.ui.getEditableElement();

                  const handleFiles = async (files) => {
                    for (const file of Array.from(files)) {
                      if (!file.type.startsWith('image/')) continue;
                      const dataUrl = await new Promise((res, rej) => {
                        const r = new FileReader();
                        r.onload = () => res(r.result);
                        r.onerror = rej;
                        r.readAsDataURL(file);
                      });

                      editor.model.change(writer => {
                        const imageType = editor.model.schema.isRegistered('imageBlock') ? 'imageBlock' : 'image';
                        const imageElement = writer.createElement(imageType, { src: dataUrl });
                        editor.model.insertContent(imageElement, editor.model.document.selection);
                      });
                    }
                  };

                  const onPaste = (evt) => {
                    const clipboard = evt.clipboardData;
                    if (!clipboard) return;
                    const files = [];
                    for (const item of clipboard.items) {
                      if (item.kind === 'file') {
                        const f = item.getAsFile();
                        if (f) files.push(f);
                      }
                    }
                    if (files.length) {
                      evt.preventDefault();
                      handleFiles(files);
                    }
                  };

                  const onDrop = (evt) => {
                    const dt = evt.dataTransfer;
                    if (!dt) return;
                    const files = Array.from(dt.files || []).filter(f => f.type && f.type.startsWith('image/'));
                    if (files.length) {
                      evt.preventDefault();
                      handleFiles(files);
                    }
                  };

                  editableEl.addEventListener('paste', onPaste);
                  editableEl.addEventListener('drop', onDrop);

                  // cleanup when editor is destroyed
                  if (editor.ui && editor.ui.getEditableElement) {
                    const origDestroy = editor.destroy;
                    editor.destroy = function() {
                      try { editableEl.removeEventListener('paste', onPaste); } catch (e) {}
                      try { editableEl.removeEventListener('drop', onDrop); } catch (e) {}
                      return origDestroy.apply(this, arguments);
                    };
                  }
                } catch (e) {
                  // ignore DOM binding errors
                }
              } catch (e) {
                console.warn('Toolbar attach failed', e);
              }
            }}
            onChange={(event, editor) => {
              setEditorData(editor.getData());
            }}
          />
        </div>
      </div>

      <div className="flex gap-4 items-center">
        <button
          onClick={handleSaveHtml}
          className="px-5 py-3 bg-blue-600 text-white rounded shadow-lg"
        >
          Save as HTML
        </button>
        <button
          onClick={handleSavePdf}
          className="px-5 py-3 bg-indigo-600 text-white rounded shadow-lg"
        >
          Save as PDF
        </button>
        <a
          className="px-5 py-3 bg-white/5 text-white rounded border border-zinc-700"
          href={`data:text/html;charset=utf-8,${encodeURIComponent(editorData)}`}
          download="document.html"
        >
          Quick Download (link)
        </a>
      </div>
    </div>
  );
}
