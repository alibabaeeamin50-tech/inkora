import { useMemo, useState } from "react";
import { Check, GitMerge, X } from "lucide-react";

import type { DocumentModel } from "../models/document.types";
import type { ReadDocumentArchiveResult } from "../services/documentTransferService";
import {
  mergeDocuments,
  normalizeDocumentForMerge,
  type MergeResolution
} from "../services/documentMergeService";
import { useDialogAccessibility } from "../../../shared/hooks/useDialogAccessibility";

import styles from "./DocumentMergeDialog.module.css";

interface DocumentMergeDialogProps {
  open: boolean;
  localDocument: DocumentModel;
  incoming: ReadDocumentArchiveResult;
  onClose: () => void;
  onApply: (document: DocumentModel) => Promise<void>;
}

export function DocumentMergeDialog({
  open,
  localDocument,
  incoming,
  onClose,
  onApply
}: DocumentMergeDialogProps) {
  const [resolutions, setResolutions] =
    useState<Record<string, MergeResolution>>({});
  const [applying, setApplying] = useState(false);
  const dialogRef = useDialogAccessibility<HTMLDivElement>(open, onClose);

  const result = useMemo(() => {
    if (!incoming.baseDocument) return null;
    return mergeDocuments(
      incoming.baseDocument,
      normalizeDocumentForMerge(localDocument),
      incoming.archiveDocument,
      resolutions
    );
  }, [incoming, localDocument, resolutions]);

  if (!open || !result) return null;

  const unresolved = result.conflicts.filter(
    (conflict) => !resolutions[conflict.id]
  );

  const handleApply = async () => {
    if (unresolved.length > 0) return;
    setApplying(true);
    try {
      await onApply(result.document);
    } finally {
      setApplying(false);
    }
  };

  return (
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !applying) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="document-merge-title"
      >
        <header className={styles.header}>
          <div className={styles.heading}>
            <span className={styles.icon}><GitMerge size={18} /></span>
            <div>
              <span className={styles.eyebrow}>OFFLINE MERGE</span>
              <h2 id="document-merge-title">ادغام تغییرات یادداشت</h2>
              <p>
                تغییرهای جداگانه خودکار ترکیب می‌شوند؛ برای موارد متعارض
                نسخهٔ نهایی را انتخاب کن.
              </p>
            </div>
          </div>
          <button
            type="button"
            className={styles.closeButton}
            onClick={onClose}
            disabled={applying}
            aria-label="بستن"
          >
            <X size={19} />
          </button>
        </header>

        <div className={styles.body}>
          <div className={styles.summary}>
            <strong>{localDocument.title}</strong>
            <span>
              {result.summary.elementsAdded} جزء افزوده
              {" · "}
              {result.summary.elementsUpdated} جزء ویرایش‌شده
              {" · "}
              {result.summary.elementsDeleted} جزء حذف‌شده
              {" · "}
              {result.summary.otherChanges} تغییر دیگر
            </span>
            <span>
              {result.conflicts.length === 0
                ? "تعارضی پیدا نشد؛ تغییرها آمادهٔ ادغام هستند."
                : `${result.conflicts.length} مورد نیازمند انتخاب توست.`}
            </span>
          </div>

          {result.conflicts.map((conflict) => (
            <section className={styles.conflict} key={conflict.id}>
              <h3>{conflict.label}</h3>
              <div className={styles.choices}>
                <label className={styles.choice}>
                  <input
                    type="radio"
                    name={conflict.id}
                    checked={resolutions[conflict.id] === "local"}
                    onChange={() =>
                      setResolutions((current) => ({
                        ...current,
                        [conflict.id]: "local"
                      }))
                    }
                  />
                  <span>
                    <strong>نسخهٔ من</strong>
                    <small>{conflict.localDescription}</small>
                  </span>
                </label>
                <label className={styles.choice}>
                  <input
                    type="radio"
                    name={conflict.id}
                    checked={resolutions[conflict.id] === "remote"}
                    onChange={() =>
                      setResolutions((current) => ({
                        ...current,
                        [conflict.id]: "remote"
                      }))
                    }
                  />
                  <span>
                    <strong>نسخهٔ دریافتی</strong>
                    <small>{conflict.remoteDescription}</small>
                  </span>
                </label>
              </div>
            </section>
          ))}
        </div>

        <footer className={styles.footer}>
          <button
            type="button"
            className={styles.cancelButton}
            onClick={onClose}
            disabled={applying}
          >
            انصراف
          </button>
          <button
            type="button"
            className={styles.applyButton}
            onClick={() => void handleApply()}
            disabled={applying || unresolved.length > 0}
          >
            <Check size={17} />
            {applying ? "در حال ادغام..." : "اعمال ادغام"}
          </button>
        </footer>
      </div>
    </div>
  );
}
