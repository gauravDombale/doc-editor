
import React from 'react';
import DocxEditorClient from '@/components/DocxEditorClient';

export default function Page() {
  return (
    <main className="min-h-screen p-8 bg-black text-white">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl font-bold mb-6">Court Document Editor</h1>
        <DocxEditorClient />
      </div>
    </main>
  );
}

