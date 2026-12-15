import {
  NotebookPen,
  Upload,
  FolderOpen
} from "lucide-react";

import styles from "./EmptyLibrary.module.css";

interface EmptyLibraryProps {
  onCreateNote: () => void;

  onImportFile: () => void;
}

export function EmptyLibrary({
  onCreateNote,
  onImportFile
}: EmptyLibraryProps) {
  return (
    <section className={styles.empty}>
      <div className={styles.illustration}>
        <div className={styles.backCard} />
        <div className={styles.frontCard}>
          <NotebookPen size={42} />
        </div>
        <div className={styles.folder}>
          <FolderOpen size={24} />
        </div>
      </div>

      <h2>کتابخانه‌ات هنوز خالی است</h2>

      <p>
        اولین یادداشتت را بساز یا یک فایل از دستگاه وارد کن.
        تمام اسناد بعد از ذخیره در همین بخش نمایش داده می‌شوند.
      </p>

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.create}
          onClick={onCreateNote}
        >
          <NotebookPen size={17} />
          ساخت اولین یادداشت
        </button>

        <button
          type="button"
          className={styles.import}
          onClick={onImportFile}
        >
          <Upload size={17} />
          افزودن فایل
        </button>
      </div>
    </section>
  );
}