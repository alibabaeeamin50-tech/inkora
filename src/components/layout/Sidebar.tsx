import {
  LayoutDashboard,
  NotebookPen,
  FileText,
  CalendarDays,
  Palette,
  Settings2,
  FolderOpen,
  PenTool
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

import { BrandMark } from "../ui/BrandMark";

import styles from "./Sidebar.module.css";

const navigation: Array<{
  label: string;
  icon: LucideIcon;
  active?: boolean;
}> = [
  { label: "داشبورد", icon: LayoutDashboard, active: true },
  { label: "یادداشت‌های من", icon: NotebookPen },
  { label: "اسناد PDF", icon: FileText },
  { label: "کتابخانه فایل‌ها", icon: FolderOpen },
  { label: "برنامه‌ریز", icon: CalendarDays }
];

export function Sidebar() {
  return (
    <aside className={styles.sidebar}>
      <BrandMark />

      <div className={styles.sectionLabel}>
        فضای کاری
      </div>

      <nav className={styles.navigation}>
        {navigation.map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className={`${styles.navItem} ${
                item.active ? styles.active : ""
              }`}
            >
              <Icon size={19} strokeWidth={1.8} />

              <span>{item.label}</span>
            </div>
          );
        })}
      </nav>

      <div className={styles.divider} />

      <div className={styles.sectionLabel}>
        ابزارها
      </div>

      <div className={styles.navItem}>
        <PenTool size={19} />
        <span>استودیوی طراحی</span>
      </div>

      <div className={styles.navItem}>
        <Palette size={19} />
        <span>پالت‌های رنگی</span>
      </div>

      <div className={styles.spacer} />

      <div className={styles.bottom}>
        <div className={styles.navItem}>
          <Settings2 size={19} />
          <span>تنظیمات</span>
        </div>

        <div className={styles.storage}>
          <div className={styles.storageIcon}>
            <FolderOpen size={18} />
          </div>

          <div>
            <strong>ذخیره‌سازی محلی</strong>
            <span>اطلاعات روی دستگاه شما</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
