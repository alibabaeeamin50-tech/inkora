import { useState } from "react";

import { Palette } from "lucide-react";

import type {
  DocumentPage,
  PageBackground
} from "../../documents/models/document.types";

import {
  PageBackgroundDialog,
  type BackgroundApplyScope
} from "./PageBackgroundDialog";

import styles from "./PageBackgroundControl.module.css";

interface PageBackgroundControlProps {
  pages: Pick<
    DocumentPage,
    "id" | "pageNumber" | "background"
  >[];

  onApply: (
    background: PageBackground,
    scope: BackgroundApplyScope,
    pageId: string
  ) => void;

  iconOnly?: boolean;
}

export function PageBackgroundControl({
  pages,
  onApply,
  iconOnly = false
}: PageBackgroundControlProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className={
          iconOnly
            ? styles.triggerIcon
            : styles.trigger
        }
        onClick={() => setOpen(true)}
        title="تنظیم پس‌زمینه صفحات"
        aria-label="تنظیم پس‌زمینه صفحات"
      >
        <Palette size={18} />

        {!iconOnly && (
          <span>پس‌زمینه صفحه</span>
        )}
      </button>

      {open && (
        <PageBackgroundDialog
          pages={pages}
          onClose={() => setOpen(false)}
          onApply={(background, scope, pageId) => {
            onApply(background, scope, pageId);
            setOpen(false);
          }}
        />
      )}
    </>
  );
}