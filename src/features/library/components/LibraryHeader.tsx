import {
  Search,
  Upload,
  Plus,
  LoaderCircle,
  FolderOpen
} from "lucide-react";

import { ThemeToggle } from "../../../components/ui/ThemeToggle";

import styles from "./LibraryHeader.module.css";

interface LibraryHeaderProps {
  query: string;

  onQueryChange: (value: string) => void;

  onCreateNote: () => void;

  onImportFile: () => void;

  importing: boolean;
}

export function LibraryHeader({
  query,
  onQueryChange,
  onCreateNote,
  onImportFile,
  importing
}: LibraryHeaderProps) {
  return (
    <header className={styles.header}>
      <div className={styles.top}>
        <div className={styles.context}>
          <span><FolderOpen size={16} /></span>
          <strong>کتابخانه شخصی</strong>
        </div>

        <div className={styles.actions}>
          <ThemeToggle />

          <button
            type="button"
            className={styles.importButton}
            onClick={onImportFile}
            disabled={importing}
          >
            {importing ? (
              <LoaderCircle size={17} className={styles.spinner} />
            ) : (
              <Upload size={17} />
            )}
            <span>{importing ? "در حال افزودن..." : "افزودن فایل"}</span>
          </button>

          <button
            type="button"
            className={styles.createButton}
            onClick={onCreateNote}
          >
            <Plus size={18} />
            <span>ساخت یادداشت</span>
          </button>
        </div>
      </div>

      <div className={styles.bottom}>
        <div className={styles.title}>
          <h1>کتابخانه من</h1>
          <p>
            یادداشت‌ها و فایل‌ها فقط روی همین دستگاه ذخیره می‌شوند؛ پس از بارگذاری اولیه، آفلاین هم در دسترس‌اند.
          </p>
        </div>

        <label className={styles.search}>
          <Search size={18} />

          <input
            aria-label="جستجو در کتابخانه"
            type="search"
            placeholder="جستجو در کتابخانه..."
            value={query}
            onChange={(event) =>
              onQueryChange(event.target.value)
            }
          />
        </label>
      </div>
    </header>
  );
}