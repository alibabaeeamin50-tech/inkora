import {
  useCallback,
  useEffect,
  useState
} from "react";

import type {
  DocumentModel
} from "../../documents/models/document.types";

import {
  getAllDocuments,
  deleteDocument
} from "../../storage/repositories/documentRepository";

export function useLibraryDocuments() {
  const [documents, setDocuments] =
    useState<DocumentModel[]>([]);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);

    setError(null);

    try {
      const result = await getAllDocuments();

      setDocuments(result);
    } catch (loadError) {
      console.error("Loading library documents failed:", loadError);
      setError(
        "دریافت اطلاعات کتابخانه ناموفق بود."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const remove = useCallback(
    async (id: string) => {
      await deleteDocument(id);

      await refresh();
    },
    [refresh]
  );

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return {
    documents,
    loading,
    error,
    refresh,
    remove
  };
}