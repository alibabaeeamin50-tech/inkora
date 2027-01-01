import {
  useEffect,
  useState
} from "react";

export const APP_THEMES = [
  {
    id: "spring",
    label: "بهاری",
    description: "سبز روشن و سرزنده",
    preview: ["#e6f5e9", "#29966f", "#f0a663"]
  },
  {
    id: "autumn",
    label: "پاییزی",
    description: "گرم و الهام‌گرفته از برگ‌ها",
    preview: ["#faeddd", "#b9532a", "#d99742"]
  },
  {
    id: "galaxy",
    label: "کهکشانی",
    description: "آسمان شب با درخشش بنفش",
    preview: ["#10142c", "#9b83ff", "#51c8dc"]
  },
  {
    id: "energy",
    label: "انرژی‌بخش",
    description: "روشن، پررنگ و پرتحرک",
    preview: ["#fff1c2", "#d94b5d", "#f29a38"]
  },
  {
    id: "calm-sea",
    label: "دریای آرام",
    description: "آبی خنک و آرامش‌بخش",
    preview: ["#e5f3f5", "#167e8c", "#6eabd0"]
  }
] as const;

export type AppTheme = (typeof APP_THEMES)[number]["id"];

const THEME_STORAGE_KEY = "inkora-theme";
const DEFAULT_THEME: AppTheme = "spring";

function isAppTheme(value: string | null): value is AppTheme {
  return APP_THEMES.some((theme) => theme.id === value);
}

function getInitialTheme(): AppTheme {
  try {
    const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
    if (savedTheme === "dark") return "galaxy";
    if (savedTheme === "light") return DEFAULT_THEME;
    return isAppTheme(savedTheme) ? savedTheme : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

export function useThemePreference() {
  const [theme, setTheme] = useState<AppTheme>(
    getInitialTheme
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;

    try {
      localStorage.setItem(
        THEME_STORAGE_KEY,
        theme
      );
    } catch {
      // The current theme remains active in memory.
    }
  }, [theme]);

  return {
    theme,
    setTheme
  };
}