import {
  Search,
  Upload,
  Plus
} from "lucide-react";

import { BrandMark } from "../../../components/ui/BrandMark";
import { ThemeToggle } from "../../../components/ui/ThemeToggle";

import styles from "./LibraryHeader.module.css";

interface LibraryHeaderProps {
  query: string;

  onQueryChange: (value: string) => void;

  onCreateNote: () => void;

  onImportFile: () => void;
}

export function LibraryHeader({
  query,
  onQueryChange,
  onCreateNote,
  onImportFile
}: LibraryHeaderProps) {
  return (
    <header className={styles.header}>
      <div className={styles.top}>
        <BrandMark />

        <div className={styles.actions}>
          <ThemeToggle />

          <button
            type="button"
            className={styles.importButton}
            onClick={onImportFile}
          >
            <Upload size={17} />
            <span>افزودن فایل</span>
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
            یادداشت‌ها، PDFها و فایل‌های شخصی
          </p>
        </div>

        <label className={styles.search}>
          <Search size={18} />

          <input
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