import {
  Moon,
  Sun
} from "lucide-react";

import {
  useThemePreference
} from "../../shared/hooks/useThemePreference";

import styles from "./ThemeToggle.module.css";

export function ThemeToggle() {
  const {
    theme,
    toggleTheme
  } = useThemePreference();

  const isDark = theme === "dark";

  return (
    <button
      type="button"
      className={styles.button}
      onClick={toggleTheme}
      aria-label={
        isDark
          ? "فعال‌کردن تم روشن"
          : "فعال‌کردن تم تاریک"
      }
      title={
        isDark
          ? "تم روشن"
          : "تم تاریک"
      }
    >
      {isDark ? (
        <Sun size={18} />
      ) : (
        <Moon size={18} />
      )}
    </button>
  );
}