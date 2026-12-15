import {
  useCallback,
  useEffect,
  useState
} from "react";

export type AppTheme = "light" | "dark";

const THEME_STORAGE_KEY = "inkora-theme";

function getInitialTheme(): AppTheme {
  try {
    const savedTheme = localStorage.getItem(
      THEME_STORAGE_KEY
    );

    return savedTheme === "dark" ? "dark" : "light";
  } catch {
    return "light";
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

  const toggleTheme = useCallback(() => {
    setTheme((current) =>
      current === "light" ? "dark" : "light"
    );
  }, []);

  return {
    theme,
    setTheme,
    toggleTheme
  };
}