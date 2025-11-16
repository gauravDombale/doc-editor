'use client';

import React, { useEffect, useState } from 'react';

export default function DocxEditorClient() {
  const [EditorComp, setEditorComp] = useState(null);

  useEffect(() => {
    let mounted = true;
    import('./DocxEditor').then((mod) => {
      if (mounted) setEditorComp(() => mod.default);
    });
    return () => {
      mounted = false;
    };
  }, []);

  if (!EditorComp) return <div>Loading editor...</div>;
  const Editor = EditorComp;
  return <Editor />;
}
