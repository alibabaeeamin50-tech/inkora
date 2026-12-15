
import {
  useMemo,
  useRef,
  useState,
  type ChangeEvent
} from "react";

import { Toaster, toast } from "sonner";

import { LibraryHeader } from "./LibraryHeader";
import { DocumentCard } from "./DocumentCard";
import { EmptyLibrary } from "./EmptyLibrary";
import { DocumentMergeDialog } from "../../documents/components/DocumentMergeDialog";
import type { DocumentModel } from "../../documents/models/document.types";

import { CreateNoteDialog } from "../../notes/components/CreateNoteDialog";

import { useLibraryDocuments } from "../hooks/useLibraryDocuments";

import { importLocalFile } from "../services/libraryImportService";

import {
  applyDocumentMerge,
  importParsedDocumentArchive,
  readDocumentArchive,
  type ReadDocumentArchiveResult
} from "../../documents/services/documentTransferService";

import {
  createEmptyNote,
  type CreateNoteInput
} from "../../documents/services/createEmptyDocument";

import {
  getAllDocuments,
  saveDocument
} from "../../storage/repositories/documentRepository";

import styles from "./LibraryHome.module.css";

// ------------------------------------------
// TYPES
// ------------------------------------------

type LibraryFilter =
  | "all"
  | "notes"
  | "pdf"
  | "media";

interface LibraryHomeProps {
  onOpenDocument: (documentId: string) => void;
}

interface LibraryFilterOption {
  id: LibraryFilter;
  label: string;
}

const FILTERS: LibraryFilterOption[] = [
  { id: "all", label: "همه اسناد" },
  { id: "notes", label: "یادداشت‌ها" },
  { id: "pdf", label: "فایل‌های PDF" },
  { id: "media", label: "رسانه‌ها" }
];

// ------------------------------------------
// COMPONENT
// ------------------------------------------

export function LibraryHome({
  onOpenDocument
}: LibraryHomeProps) {
  // ----------------------------------------
  // DOCUMENT DATABASE
  // ----------------------------------------

  const {
    documents,
    loading,
    error,
    refresh,
    remove
  } = useLibraryDocuments();

  // ----------------------------------------
  // LOCAL STATE
  // ----------------------------------------

  const [query, setQuery] = useState("");

  const [filter, setFilter] =
    useState<LibraryFilter>("all");

  const [createDialogOpen, setCreateDialogOpen] =
    useState(false);

  const [importing, setImporting] = useState(false);

  const [mergeRequest, setMergeRequest] = useState<{
    document: DocumentModel;
    incoming: ReadDocumentArchiveResult;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // ----------------------------------------
  // CREATE NOTE
  // ----------------------------------------

  const handleCreateNote = () => {
    setCreateDialogOpen(true);
  };

  const handleSaveNote = async (
    input: CreateNoteInput
  ) => {
    try {
      const document = createEmptyNote(input);

      await saveDocument(document);

      await refresh();

      setCreateDialogOpen(false);

      toast.success(
        "یادداشت جدید با ظاهر اختصاصی ساخته شد."
      );

    } catch (error) {
      console.error("Create note error:", error);

      toast.error(
        "ساخت یادداشت ناموفق بود."
      );
    }
  };

  // ----------------------------------------
  // IMPORT FILE
  // ----------------------------------------

  const handleImportClick = () => {
    if (importing) return;

    fileInputRef.current?.click();
  };

  const handleImportFile = async (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    if (!file) return;

    setImporting(true);

    try {
      if (file.name.toLowerCase().endsWith(".inkora")) {
        const incoming = await readDocumentArchive(file);
        const collaboration = incoming.archiveDocument.collaboration;
        if (collaboration?.baseRevisionId) {
          const localDocuments = await getAllDocuments();
          const candidates = localDocuments.filter(
            (document) =>
              document.collaboration?.lineageId ===
                collaboration.lineageId &&
              !document.collaboration.baseRevisionId
          );
          if (candidates.length === 1 && incoming.baseDocument) {
            setMergeRequest({
              document: candidates[0],
              incoming
            });
            toast.info(
              "یادداشت اصلی پیدا شد. تغییرها را بررسی و ادغام کن."
            );
            return;
          }

          const copied = await importParsedDocumentArchive(incoming);
          await refresh();
          toast.info(
            candidates.length > 1
              ? "چند یادداشت با این شناسه پیدا شد؛ فایل به‌صورت کپی مستقل وارد شد."
              : "یادداشت اصلی پیدا نشد؛ فایل به‌صورت کپی مستقل وارد شد."
          );
          toast.success(`${copied.title} به کتابخانه اضافه شد.`);
          return;
        }

        const document = await importParsedDocumentArchive(incoming);
        await refresh();
        toast.success(`${document.title} به کتابخانه اضافه شد.`);
        return;
      }

      const document = await importLocalFile(file);

      await refresh();

      toast.success(
        `${document.title} به کتابخانه اضافه شد.`
      );

    } catch (error) {
      console.error("Import file error:", error);

      toast.error(
        error instanceof Error
          ? error.message
          : "واردکردن فایل ناموفق بود."
      );

    } finally {
      setImporting(false);

      // Allow importing the same file again.
      event.target.value = "";
    }
  };

  const handleApplyMerge = async (mergedDocument: DocumentModel) => {
    if (!mergeRequest) return;

    try {
      await applyDocumentMerge(
        mergeRequest.document,
        mergedDocument,
        mergeRequest.incoming
      );
      await refresh();
      toast.success("تغییرهای یادداشت با موفقیت ادغام شدند.");
      setMergeRequest(null);
    } catch (error) {
      console.error("Document merge error:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "ادغام تغییرها ناموفق بود."
      );
      setMergeRequest(null);
    }
  };

  // ----------------------------------------
  // DELETE DOCUMENT
  // ----------------------------------------

  const handleDelete = async (id: string) => {
    const confirmed = window.confirm(
      "آیا از حذف این سند مطمئن هستی؟ فایل‌های رسانه‌ای وابسته نیز حذف می‌شوند."
    );

    if (!confirmed) return;

    try {
      await remove(id);

      toast.success("سند با موفقیت حذف شد.");

    } catch (error) {
      console.error("Delete document error:", error);

      toast.error(
        "حذف سند ناموفق بود."
      );
    }
  };

  // ----------------------------------------
  // OPEN DOCUMENT
  // ----------------------------------------

  const handleOpenDocument = (documentId: string) => {
    if (!documentId) return;

    onOpenDocument(documentId);
  };

  // ----------------------------------------
  // SEARCH AND FILTER
  // ----------------------------------------

  const filteredDocuments = useMemo(() => {
    const normalizedQuery = query
      .trim()
      .toLocaleLowerCase();

    return documents.filter((document) => {
      const mimeType =
        document.source?.mimeType ?? "";

      const isMedia =
        Boolean(document.source) &&
        document.kind !== "pdf";

      const matchesFilter =
        filter === "all" ||
        (
          filter === "notes" &&
          document.kind === "note" &&
          !isMedia
        ) ||
        (
          filter === "pdf" &&
          document.kind === "pdf"
        ) ||
        (
          filter === "media" &&
          isMedia
        );

      const searchText = [
        document.title,
        document.source?.fileName ?? "",
        mimeType
      ]
        .join(" ")
        .toLocaleLowerCase();

      const matchesQuery =
        !normalizedQuery ||
        searchText.includes(normalizedQuery);

      return matchesFilter && matchesQuery;
    });
  }, [documents, filter, query]);

  // ----------------------------------------
  // RENDER
  // ----------------------------------------

  return (
    <>
      <main className={styles.page}>

        {/* Notifications */}

        <Toaster
          position="top-center"
          dir="rtl"
          richColors
        />

        {/* Hidden file input */}

        <input
          ref={fileInputRef}
          type="file"
          hidden
          accept=".inkora,application/vnd.inkora+zip,.pdf,image/*,video/*,audio/*"
          onChange={handleImportFile}
          disabled={importing}
        />

        {/* Library header */}

        <LibraryHeader
          query={query}
          onQueryChange={setQuery}
          onCreateNote={handleCreateNote}
          onImportFile={handleImportClick}
        />

        {/* Library content */}

        <section className={styles.content}>

          {/* Section heading */}

          <div className={styles.sectionHeader}>
            <div>
              <h2>اسناد من</h2>

              <span>
                {documents.length.toLocaleString("fa-IR")}
                {" "}
                سند ذخیره‌شده
              </span>
            </div>

            <div className={styles.sortLabel}>
              مرتب‌سازی بر اساس آخرین تغییر
            </div>
          </div>

          {/* Filters */}

          <div className={styles.filters}>
            {FILTERS.map((item) => (
              <button
                type="button"
                key={item.id}
                onClick={() => setFilter(item.id)}
                className={
                  filter === item.id
                    ? styles.activeFilter
                    : styles.filter
                }
                aria-pressed={filter === item.id}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Loading state */}

          {loading && (
            <div className={styles.message}>
              در حال دریافت اسناد...
            </div>
          )}

          {/* Error state */}

          {!loading && error && (
            <div className={styles.error}>
              <span>{error}</span>

              <button
                type="button"
                onClick={() => void refresh()}
              >
                تلاش دوباره
              </button>
            </div>
          )}

          {/* Empty library */}

          {!loading &&
            !error &&
            documents.length === 0 && (
              <EmptyLibrary
                onCreateNote={handleCreateNote}
                onImportFile={handleImportClick}
              />
            )}

          {/* No search results */}

          {!loading &&
            !error &&
            documents.length > 0 &&
            filteredDocuments.length === 0 && (
              <div className={styles.message}>
                سندی با این مشخصات پیدا نشد.
              </div>
            )}

          {/* Documents grid */}

          {!loading &&
            !error &&
            filteredDocuments.length > 0 && (
              <div className={styles.grid}>
                {filteredDocuments.map((document) => (
                  <DocumentCard
                    key={document.id}
                    document={document}

                    onOpen={() =>
                      handleOpenDocument(document.id)
                    }

                    onDelete={() =>
                      void handleDelete(document.id)
                    }
                  />
                ))}
              </div>
            )}

        </section>

        {/* Footer */}

        <footer className={styles.footer}>
          <span>INKORA</span>

          <span>
            فضای شخصی یادداشت‌ها و اسناد شما
          </span>
        </footer>

      </main>

      {/* Create note dialog */}

      <CreateNoteDialog
        open={createDialogOpen}

        onClose={() =>
          setCreateDialogOpen(false)
        }

        onCreate={handleSaveNote}
      />

      {mergeRequest && (
        <DocumentMergeDialog
          key={
            mergeRequest.incoming.archiveDocument.collaboration?.revisionId ??
            mergeRequest.incoming.archiveDocument.id
          }
          open
          localDocument={mergeRequest.document}
          incoming={mergeRequest.incoming}
          onClose={() => setMergeRequest(null)}
          onApply={handleApplyMerge}
        />
      )}
    </>
  );
}
