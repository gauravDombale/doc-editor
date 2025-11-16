'use client';

import React, { useRef, useState } from 'react';
import { CKEditor } from '@ckeditor/ckeditor5-react';
import DecoupledEditor from '@ckeditor/ckeditor5-build-decoupled-document';
import mammoth from 'mammoth/mammoth.browser';

// CKEditor CSS import removed to avoid bundled path issues in some builds.
// If you want editor theme styles, add the appropriate CSS from the build or CDN.

export default function DocxEditor() {
  const [editorData, setEditorData] = useState('<p>Upload a .docx to edit</p>');
  const toolbarContainerRef = useRef(null);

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
                  // If toolbar already has a parent, remove it before appending
                  if (toolbarEl.parentElement) toolbarEl.parentElement.removeChild(toolbarEl);
                  toolbarContainerRef.current.appendChild(toolbarEl);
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
