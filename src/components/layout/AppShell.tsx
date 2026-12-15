import { useState } from "react";

import { LibraryHome } from
  "../../features/library/components/LibraryHome";

import { EditorWorkspace } from
  "../../features/editor/components/EditorWorkspace";

export function AppShell() {
  const [activeDocumentId, setActiveDocumentId] =
    useState<string | null>(null);

  if (activeDocumentId) {
    return (
      <EditorWorkspace
        documentId={activeDocumentId}
        onBack={() => setActiveDocumentId(null)}
      />
    );
  }

  return (
    <LibraryHome
      onOpenDocument={setActiveDocumentId}
    />
  );
}