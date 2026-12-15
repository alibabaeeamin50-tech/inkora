
import {
  useCallback,
  useEffect,
  useRef,
  useState
} from "react";

import { inkoraDB } from "../../storage/db/inkora.db";

import type {
  EditorPreferences
} from "../models/editorPreferences.types";

import {
  DEFAULT_EDITOR_PREFERENCES,
  MAX_CANVAS_SCROLL_EXTENT
} from "../models/editorPreferences.types";

function normalizePreferences(
  value: unknown
): EditorPreferences {
  if (!value || typeof value !== "object") {
    return { ...DEFAULT_EDITOR_PREFERENCES };
  }

  const saved = value as Partial<EditorPreferences>;

  const recentColors =
    Array.isArray(saved.recentColors)
      ? saved.recentColors
          .filter(
            (color): color is string =>
              typeof color === "string" &&
              /^#[0-9a-f]{6}$/i.test(color)
          )
          .slice(0, 10)
      : DEFAULT_EDITOR_PREFERENCES.recentColors;

  return {
    ...DEFAULT_EDITOR_PREFERENCES,

    toolbarPosition:
      saved.toolbarPosition === "side"
        ? "side"
        : "top",

    toolbarSize:
      saved.toolbarSize === "compact" ||
      saved.toolbarSize === "wide"
        ? saved.toolbarSize
        : "standard",

    interactionMode:
      saved.interactionMode === "navigation"
        ? "navigation"
        : "ink",

    horizontalScrollExtent:
      normalizeScrollExtent(
        saved.horizontalScrollExtent,
        DEFAULT_EDITOR_PREFERENCES.horizontalScrollExtent
      ),

    verticalScrollExtent:
      normalizeScrollExtent(
        saved.verticalScrollExtent,
        DEFAULT_EDITOR_PREFERENCES.verticalScrollExtent
      ),

    selectedColor:
      typeof saved.selectedColor === "string" &&
      /^#[0-9a-f]{6}$/i.test(saved.selectedColor)
        ? saved.selectedColor
        : DEFAULT_EDITOR_PREFERENCES.selectedColor,

    recentColors,

    eraserMode:
      saved.eraserMode === "area"
        ? "area"
        : "stroke",

    eraserSize:
      typeof saved.eraserSize === "number" &&
      Number.isFinite(saved.eraserSize)
        ? Math.max(5, Math.min(100, saved.eraserSize))
        : DEFAULT_EDITOR_PREFERENCES.eraserSize,

    shapeRecognitionEnabled:
      typeof saved.shapeRecognitionEnabled === "boolean"
        ? saved.shapeRecognitionEnabled
        : true
  };
}

function normalizeScrollExtent(
  value: unknown,
  fallback: number
): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(
        0,
        Math.min(MAX_CANVAS_SCROLL_EXTENT, Math.round(value))
      )
    : fallback;
}

export function useEditorPreferences() {
  const [preferences, setPreferences] =
    useState<EditorPreferences>(
      DEFAULT_EDITOR_PREFERENCES
    );

  const [ready, setReady] = useState(false);

  const preferencesRef = useRef(
    DEFAULT_EDITOR_PREFERENCES
  );

  useEffect(() => {
    let active = true;

    async function loadPreferences() {
      try {
        const record = await inkoraDB.settings.get(
          "inkora-editor-preferences-v1"
        );

        const loaded = normalizePreferences(
          record?.value
        );

        if (!active) return;

        preferencesRef.current = loaded;

        setPreferences(loaded);
      } catch (error) {
        console.error(
          "Loading editor preferences failed:",
          error
        );
      } finally {
        if (active) {
          setReady(true);
        }
      }
    }

    void loadPreferences();

    return () => {
      active = false;
    };
  }, []);

  const updatePreferences = useCallback(
    async (
      changes: Partial<EditorPreferences>
    ) => {
      const next: EditorPreferences = {
        ...preferencesRef.current,
        ...changes
      };

      preferencesRef.current = next;

      setPreferences(next);

      await inkoraDB.settings.put({
        key: "inkora-editor-preferences-v1",
        value: next,
        updatedAt: Date.now()
      });
    },
    []
  );

  return {
    preferences,
    ready,
    updatePreferences
  };
}
