import {
  Search,
  Bell,
  CircleHelp,
  Plus
} from "lucide-react";

import styles from "./Topbar.module.css";

export function Topbar() {
  return (
    <header className={styles.topbar}>
      <div className={styles.search}>
        <Search size={18} />

        <span>جستجو در یادداشت‌ها و اسناد...</span>

        <kbd>Ctrl K</kbd>
      </div>

      <div className={styles.actions}>
        <div className={styles.iconButton}>
          <CircleHelp size={19} />
        </div>

        <div className={styles.iconButton}>
          <Bell size={19} />
        </div>

        <div className={styles.divider} />

        <div className={styles.profile}>
          <span>م</span>
        </div>

        <div className={styles.createButton}>
          <Plus size={17} />
          <span>ایجاد جدید</span>
        </div>
      </div>
    </header>
  );
}
