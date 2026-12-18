
import {
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent
} from "react";
import { useLiveQuery } from "dexie-react-hooks";

import { Toaster, toast } from "sonner";
import { Folder, FolderPlus, Search, Trash2, X } from "lucide-react";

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
import { requestPersistentLocalStorage } from "../../storage/services/localStoragePersistence";
import { useDialogAccessibility } from "../../../shared/hooks/useDialogAccessibility";
import {
  createDocumentFolder, deleteDocumentFolder, FOLDER_COLORS, FOLDER_PATTERN_NAMES,
  getFolderPattern, listDocumentFolders, moveDocumentToFolder, updateDocumentTitle
} from "../services/libraryFolderService";

import styles from "./LibraryHome.module.css";

// ------------------------------------------
// TYPES
// ------------------------------------------

type LibraryFilter =
  | "all"
  | "notes"
  | "pdf"
  | "pptx"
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
  { id: "pptx", label: "پاورپوینت‌ها" },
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
  const [selectedFolderId, setSelectedFolderId] = useState("all");
  const [folderDialogOpen, setFolderDialogOpen] = useState(false);
  const [folderName, setFolderName] = useState("");
  const [folderColor, setFolderColor] = useState<string>(FOLDER_COLORS[0]);
  const [folderPattern, setFolderPattern] = useState(0);
  const [renameRequest, setRenameRequest] = useState<DocumentModel | null>(null);
  const [renameTitle, setRenameTitle] = useState("");
  const [renaming, setRenaming] = useState(false);

  const [createDialogOpen, setCreateDialogOpen] =
    useState(false);

  const [importing, setImporting] = useState(false);

  const [mergeRequest, setMergeRequest] = useState<{
    document: DocumentModel;
    incoming: ReadDocumentArchiveResult;
  } | null>(null);

  const [deleteRequest, setDeleteRequest] =
    useState<DocumentModel | null>(null);
  const [deleting, setDeleting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const persistenceNoticeShown = useRef(false);
  const folders = useLiveQuery(() => listDocumentFolders(), []) ?? [];
  const deleteDialogRef = useDialogAccessibility<HTMLElement>(
    Boolean(deleteRequest),
    () => {
      if (!deleting) setDeleteRequest(null);
    }
  );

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
      await requestPersistentStorage();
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
      await requestPersistentStorage();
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

  const requestPersistentStorage = async () => {
    const persistent = await requestPersistentLocalStorage();
    if (persistent === false && !persistenceNoticeShown.current) {
      persistenceNoticeShown.current = true;
      toast.info("فایل‌ها روی همین دستگاه ذخیره می‌شوند؛ مرورگر اجازهٔ محافظت در برابر پاک‌سازی خودکار را نداد. از سندهای مهم خروجی ‎.inkora نگه دارید.");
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

  const handleDelete = async () => {
    if (!deleteRequest || deleting) return;
    setDeleting(true);
    try {
      await remove(deleteRequest.id);

      toast.success("سند با موفقیت حذف شد.");
      setDeleteRequest(null);

    } catch (error) {
      console.error("Delete document error:", error);

      toast.error(
        "حذف سند ناموفق بود."
      );
    } finally {
      setDeleting(false);
    }
  };

  const handleRenameDocument = async (event: FormEvent) => {
    event.preventDefault();
    if (!renameRequest || renaming) return;
    setRenaming(true);
    try { await updateDocumentTitle(renameRequest.id, renameTitle); await refresh(); setRenameRequest(null); toast.success("نام سند تغییر کرد."); }
    catch (error) { toast.error(error instanceof Error ? error.message : "تغییر نام سند ناموفق بود."); }
    finally { setRenaming(false); }
  };

  const handleCreateFolder = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await createDocumentFolder({ name: folderName, color: folderColor, patternIndex: folderPattern });
      setFolderName(""); setFolderDialogOpen(false); toast.success("پوشهٔ تازه ساخته شد.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "ساخت پوشه ناموفق بود."); }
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
        document.kind === "note";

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
          filter === "pptx" &&
          document.kind === "pptx"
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

      const matchesFolder = selectedFolderId === "all" || (selectedFolderId === "unfiled" ? !document.folderId : document.folderId === selectedFolderId);
      return matchesFilter && matchesQuery && matchesFolder;
    });
  }, [documents, filter, query, selectedFolderId]);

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
          accept=".inkora,application/vnd.inkora+zip,.pdf,.pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation,image/*,video/*,audio/*"
          onChange={handleImportFile}
          disabled={importing}
        />

        {/* Library header */}

        <LibraryHeader
          query={query}
          onQueryChange={setQuery}
          onCreateNote={handleCreateNote}
          onImportFile={handleImportClick}
          importing={importing}
        />

        {/* Library content */}

        <section className={styles.content}>

          {/* Section heading */}

          <div className={styles.sectionHeader}>
            <div>
              <h2>اسناد من</h2>

              <span>
                {filteredDocuments.length.toLocaleString("fa-IR")}
                {" از "}
                {documents.length.toLocaleString("fa-IR")}
                {" سند"}
              </span>
            </div>

            <div className={styles.sortLabel}>
              مرتب‌سازی بر اساس آخرین تغییر
            </div>
          </div>

          {/* Filters */}

          <div className={styles.filters}>
            <span className={styles.filterLabel}>نمایش:</span>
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
                aria-label={`نمایش ${item.label}`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className={styles.folderBar}>
            <div className={styles.folderBarHeading}><strong>پوشه‌ها</strong><button type="button" className={styles.createFolderButton} onClick={() => setFolderDialogOpen(true)}><FolderPlus size={15} />ساخت پوشه</button></div>
            <div className={styles.folderOptions}>
              <button type="button" className={selectedFolderId === "all" ? styles.folderOptionActive : styles.folderOption} onClick={() => setSelectedFolderId("all")}><Folder size={15} />همه <i>{documents.length}</i></button>
              <button type="button" className={selectedFolderId === "unfiled" ? styles.folderOptionActive : styles.folderOption} onClick={() => setSelectedFolderId("unfiled")}>بدون پوشه <i>{documents.filter((document) => !document.folderId).length}</i></button>
              {folders.map((folder) => <div className={styles.folderOptionWrap} key={folder.id}><button type="button" className={selectedFolderId === folder.id ? styles.folderOptionActive : styles.folderOption} onClick={() => setSelectedFolderId(folder.id)}><span className={styles.folderSwatch} style={getFolderPattern(folder.patternIndex, folder.color)}><Folder size={13} /></span>{folder.name}<i>{documents.filter((document) => document.folderId === folder.id).length}</i></button><button type="button" className={styles.deleteFolderButton} title={`حذف پوشه ${folder.name}`} aria-label={`حذف پوشه ${folder.name}`} onClick={() => void deleteDocumentFolder(folder.id).then(() => refresh()).then(() => { if (selectedFolderId === folder.id) setSelectedFolderId("all"); toast.success("پوشه حذف شد؛ اسناد حفظ شدند."); }).catch(() => toast.error("حذف پوشه ناموفق بود."))}><Trash2 size={13} /></button></div>)}
            </div>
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
                importing={importing}
              />
            )}

          {/* No search results */}

          {!loading &&
            !error &&
            documents.length > 0 &&
            filteredDocuments.length === 0 && (
              <div className={styles.noResults}>
                <Search size={22} />
                <strong>سندی با این مشخصات پیدا نشد</strong>
                <span>عبارت جستجو یا فیلتر انتخاب‌شده را تغییر بده.</span>
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setFilter("all");
                    setSelectedFolderId("all");
                  }}
                >
                  پاک‌کردن جستجو و فیلتر
                </button>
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
                    folder={folders.find((folder) => folder.id === document.folderId)}
                    folders={folders}
                    onRename={() => { setRenameRequest(document); setRenameTitle(document.title); }}
                    onMoveToFolder={(folderId) => void moveDocumentToFolder(document.id, folderId).then(() => refresh()).then(() => toast.success("سند به‌روزرسانی شد.")).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "انتقال سند ناموفق بود."))}

                    onOpen={() =>
                      handleOpenDocument(document.id)
                    }

                    onDelete={() =>
                      setDeleteRequest(document)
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

      {folderDialogOpen && <div className={styles.folderDialogBackdrop} onMouseDown={(event) => { if (event.target === event.currentTarget) setFolderDialogOpen(false); }}><form className={styles.folderDialog} onSubmit={(event) => void handleCreateFolder(event)}><header><div><span>کتابخانهٔ شخصی</span><h2>ساخت پوشه</h2></div><button type="button" onClick={() => setFolderDialogOpen(false)} aria-label="بستن"><X size={18} /></button></header><label className={styles.folderNameField}>نام پوشه<input autoFocus maxLength={40} value={folderName} onChange={(event) => setFolderName(event.target.value)} placeholder="مثلاً درس زیست‌شناسی" /></label><strong>رنگ پوشه <small>۲۰ رنگ</small></strong><div className={styles.folderColorGrid}>{FOLDER_COLORS.map((color) => <button type="button" key={color} className={folderColor === color ? styles.folderColorSelected : styles.folderColor} style={{ backgroundColor: color }} onClick={() => setFolderColor(color)} aria-label={`انتخاب رنگ ${color}`} />)}</div><strong>طرح روی پوشه <small>۲۰ طرح</small></strong><div className={styles.folderPatternGrid}>{FOLDER_PATTERN_NAMES.map((name, index) => <button type="button" key={name} className={folderPattern === index ? styles.folderPatternSelected : styles.folderPattern} onClick={() => setFolderPattern(index)}><span style={getFolderPattern(index, folderColor)} /><small>{name}</small></button>)}</div><button type="submit" className={styles.folderSubmit}><FolderPlus size={16} />ساخت پوشه</button></form></div>}
      {folderDialogOpen && <div className={styles.folderDialogBackdrop} onMouseDown={(event) => { if (event.target === event.currentTarget) setFolderDialogOpen(false); }}><form className={styles.folderDialog} onSubmit={(event) => void handleCreateFolder(event)}><header><div><span>کتابخانهٔ شخصی</span><h2>ساخت پوشه</h2></div><button type="button" onClick={() => setFolderDialogOpen(false)} aria-label="بستن"><X size={18} /></button></header><label className={styles.folderNameField}>نام پوشه<input autoFocus maxLength={40} value={folderName} onChange={(event) => setFolderName(event.target.value)} placeholder="مثلاً درس زیست‌شناسی" /></label><strong>رنگ پوشه <small>۲۰ رنگ</small></strong><div className={styles.folderColorGrid}>{FOLDER_COLORS.map((color) => <button type="button" key={color} className={folderColor === color ? styles.folderColorSelected : styles.folderColor} style={{ backgroundColor: color }} onClick={() => setFolderColor(color)} aria-label={`انتخاب رنگ ${color}`} />)}</div><strong>طرح روی پوشه <small>۲۰ طرح</small></strong><div className={styles.folderPatternGrid}>{FOLDER_PATTERN_NAMES.map((name, index) => <button type="button" key={name} className={folderPattern === index ? styles.folderPatternSelected : styles.folderPattern} onClick={() => setFolderPattern(index)}><span style={getFolderPattern(index, folderColor)} /><small>{name}</small></button>)}</div><button type="submit" className={styles.folderSubmit}><FolderPlus size={16} />ساخت پوشه</button></form></div>}

      {renameRequest && <div className={styles.folderDialogBackdrop} onMouseDown={(event) => { if (event.target === event.currentTarget && !renaming) setRenameRequest(null); }}><form className={styles.folderDialog} onSubmit={(event) => void handleRenameDocument(event)}><header><div><span>{renameRequest.kind === "note" ? "یادداشت" : "فایل"}</span><h2>تغییر نام سند</h2></div><button type="button" onClick={() => setRenameRequest(null)} aria-label="بستن"><X size={18} /></button></header><label className={styles.folderNameField}>نام تازه<input autoFocus maxLength={120} value={renameTitle} onChange={(event) => setRenameTitle(event.target.value)} /></label><p className={styles.renameHelp}>نام فایل اصلی هم‌زمان به‌روزرسانی می‌شود؛ پسوند فایل حفظ خواهد شد.</p><button type="submit" className={styles.folderSubmit} disabled={renaming}>{renaming ? "در حال ذخیره…" : "ذخیرهٔ نام"}</button></form></div>}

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

      {deleteRequest && (
        <div
          className={styles.deleteOverlay}
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !deleting
            ) {
              setDeleteRequest(null);
            }
          }}
        >
          <section
            ref={deleteDialogRef}
            className={styles.deleteDialog}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-document-title"
            aria-describedby="delete-document-description"
            dir="rtl"
          >
            <button
              type="button"
              className={styles.closeDeleteDialog}
              onClick={() => setDeleteRequest(null)}
              aria-label="بستن"
              disabled={deleting}
            >
              <X size={18} />
            </button>
            <span className={styles.deleteIcon}>
              <Trash2 size={21} />
            </span>
            <h2 id="delete-document-title">حذف سند؟</h2>
            <p id="delete-document-description">
              «{deleteRequest.title}» و فایل‌های وابسته‌اش برای همیشه از این دستگاه حذف می‌شوند.
            </p>
            <div className={styles.deleteActions}>
              <button
                type="button"
                className={styles.cancelDelete}
                onClick={() => setDeleteRequest(null)}
                disabled={deleting}
              >
                انصراف
              </button>
              <button
                type="button"
                className={styles.confirmDelete}
                onClick={() => void handleDelete()}
                disabled={deleting}
              >
                <Trash2 size={15} />
                {deleting ? "در حال حذف..." : "حذف سند"}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
