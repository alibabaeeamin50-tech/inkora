
import { useState } from "react";

import { List } from "lucide-react";

import type {
  DocumentPage
} from "../../documents/models/document.types";

import type {
  PageLineStyleConfig,
  PageLineApplyScope
} from "../../documents/models/pageLine.types";

import {
  PageLineStyleDialog
} from "./PageLineStyleDialog";

import styles from "./PageLineStyleControl.module.css";

interface PageLineStyleControlProps {
  pages: Pick<
    DocumentPage,
    "id" | "pageNumber" | "background"
  >[];

  onApply: (
    config: PageLineStyleConfig,
    scope: PageLineApplyScope,
    pageId: string
  ) => void;
}

export function PageLineStyleControl({
  pages,
  onApply
}: PageLineStyleControlProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className={styles.trigger}
        onClick={() => setOpen(true)}
        title="تنظیم خطوط صفحه"
        aria-label="تنظیم خطوط صفحه"
      >
        <List size={18} />
      </button>

      {open && (
        <PageLineStyleDialog
          pages={pages}
          onClose={() => setOpen(false)}
          onApply={(config, scope, pageId) => {
            onApply(config, scope, pageId);
            setOpen(false);
          }}
        />
      )}
    </>
  );
}
