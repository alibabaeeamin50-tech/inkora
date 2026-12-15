import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent
} from "react";

import {
  useEditor,
  useEditorState,
  EditorContent
} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Color from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import {
  FontSize,
  TextStyle
} from "@tiptap/extension-text-style";
import Placeholder from "@tiptap/extension-placeholder";

import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  GripVertical,
  Highlighter,
  Italic,
  Palette,
  Strikethrough,
  Trash2,
  Type,
  Underline
} from "lucide-react";

import type {
  DocumentElement,
  TextCardColorId,
  TextCardElement as TextCardElementModel,
  TextCardTemplateId
} from "../../documents/models/element.types";

import type {
  EditorTool
} from "../../editor/models/ink.types";

import {
  TEXT_CARD_COLORS,
  TEXT_CARD_TEMPLATES,
  getTextCardTheme
} from "../constants/textCardStyles";

import styles from "./TextCard.module.css";

const editorExtensions = [
  StarterKit,
  TextStyle,
  FontSize,
  Color,
  Highlight.configure({ multicolor: true }),
  TextAlign.configure({
    types: ["paragraph", "heading"]
  }),
  Placeholder.configure({
    placeholder: "متن خود را اینجا بنویسید..."
  })
];

const FONT_SIZE_OPTIONS = [
  { value: "10px", label: "۱۰" },
  { value: "12px", label: "۱۲" },
  { value: "14px", label: "۱۴" },
  { value: "16px", label: "۱۶" },
  { value: "18px", label: "۱۸" },
  { value: "20px", label: "۲۰" },
  { value: "24px", label: "۲۴" },
  { value: "28px", label: "۲۸" },
  { value: "32px", label: "۳۲" }
] as const;

interface TextCardProps {
  element: TextCardElementModel;
  pageId: string;
  pageWidth: number;
  pageHeight: number;
  activeTool: EditorTool;
  onUpdate: (
    pageId: string,
    elementId: string,
    changes: Partial<DocumentElement>
  ) => void;
  onMove: (
    pageId: string,
    elementId: string,
    deltaX: number,
    deltaY: number
  ) => void;
  onDelete: (
    pageId: string,
    elementId: string
  ) => void;
}

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  pageRect: DOMRect;
}

type TextCardStyle = CSSProperties & {
  "--card-surface": string;
  "--card-border": string;
  "--card-accent": string;
  "--card-text-color": string;
};

function stopToolbarPointerDown(
  event: ReactPointerEvent<HTMLButtonElement>
) {
  event.preventDefault();
}

export function TextCard({
  element,
  pageId,
  pageWidth,
  pageHeight,
  activeTool,
  onUpdate,
  onMove,
  onDelete
}: TextCardProps) {
  const dragRef = useRef<DragState | null>(null);
  const [toolbarOpen, setToolbarOpen] = useState(false);
  const [stylePanelOpen, setStylePanelOpen] = useState(false);

  const editor = useEditor({
    extensions: editorExtensions,
    content: element.content,
    editable: !element.locked,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        "aria-label": "متن کادر",
        dir: "auto"
      }
    },
    onFocus: () => setToolbarOpen(true),
    onUpdate: ({ editor: currentEditor }) => {
      onUpdate(pageId, element.id, {
        content: currentEditor.getHTML()
      });
    }
  });

  useEffect(() => {
    if (editor && editor.getHTML() !== element.content) {
      editor.commands.setContent(element.content, {
        emitUpdate: false
      });
    }
  }, [editor, element.content]);

  useEffect(() => {
    editor?.setEditable(!element.locked);
  }, [editor, element.locked]);

  const activeFormatting = useEditorState({
    editor,
    selector: ({ editor: currentEditor }) => ({
      bold: currentEditor?.isActive("bold") ?? false,
      italic: currentEditor?.isActive("italic") ?? false,
      underline: currentEditor?.isActive("underline") ?? false,
      strike: currentEditor?.isActive("strike") ?? false,
      highlight: currentEditor?.isActive("highlight") ?? false,
      alignLeft: currentEditor?.isActive({ textAlign: "left" }) ?? false,
      alignCenter: currentEditor?.isActive({ textAlign: "center" }) ?? false,
      alignRight: currentEditor?.isActive({ textAlign: "right" }) ?? false,
      fontSize: (() => {
        const size = currentEditor?.getAttributes("textStyle").fontSize;
        return typeof size === "string" ? size : "";
      })(),
      textColor: (() => {
        const color = currentEditor?.getAttributes("textStyle").color;
        return typeof color === "string" ? color : undefined;
      })()
    })
  });

  const theme = getTextCardTheme(element.colorId);
  const cardStyle: TextCardStyle = {
    "--card-surface": theme.surface,
    "--card-border": theme.border,
    "--card-accent": theme.accent,
    "--card-text-color": element.textColor
  };

  const updateElement = (
    changes: Partial<TextCardElementModel>
  ) => {
    onUpdate(pageId, element.id, changes);
  };

  const startDrag = (
    event: ReactPointerEvent<HTMLButtonElement>
  ) => {
    if (activeTool !== "select" || element.locked) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;

    const pageRect = event.currentTarget
      .closest("[data-page-content]")
      ?.getBoundingClientRect();

    if (!pageRect) return;

    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      pageRect
    };
  };

  const moveDrag = (
    event: ReactPointerEvent<HTMLButtonElement>
  ) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    event.preventDefault();
    event.currentTarget.style.transform =
      `translate3d(${event.clientX - drag.startX}px, ${
        event.clientY - drag.startY
      }px, 0)`;
  };

  const endDrag = (
    event: ReactPointerEvent<HTMLButtonElement>
  ) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const deltaX =
      ((event.clientX - drag.startX) / drag.pageRect.width) *
      pageWidth;
    const deltaY =
      ((event.clientY - drag.startY) / drag.pageRect.height) *
      pageHeight;

    dragRef.current = null;
    event.currentTarget.style.transform = "";

    if (Math.hypot(deltaX, deltaY) > 0.5) {
      onMove(pageId, element.id, deltaX, deltaY);
    }

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const changeColor = (colorId: TextCardColorId) => {
    updateElement({ colorId });
    setStylePanelOpen(false);
  };

  const changeTemplate = (templateId: TextCardTemplateId) => {
    updateElement({ templateId });
    setStylePanelOpen(false);
  };

  const colorOptions = [
    ...TEXT_CARD_COLORS,
    {
      id: "transparent" as const,
      label: "شفاف",
      surface: "transparent",
      border: "#b9b4c7",
      accent: "#695CFA",
      foreground: "#35276F"
    }
  ];

  return (
    <section
      className={styles.card}
      data-template={element.templateId}
      data-color={element.colorId}
      style={cardStyle}
      onFocusCapture={() => setToolbarOpen(true)}
      onBlurCapture={(event) => {
        const nextTarget = event.relatedTarget;
        if (
          !(nextTarget instanceof Node) ||
          !event.currentTarget.contains(nextTarget)
        ) {
          setToolbarOpen(false);
          setStylePanelOpen(false);
        }
      }}
    >
      <header className={styles.header}>
        {activeTool === "select" && !element.locked && (
          <button
            type="button"
            className={styles.dragHandle}
            aria-label="جابه‌جایی کادر متنی"
            title="برای جابه‌جایی بکش"
            onPointerDown={startDrag}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
          >
            <GripVertical size={15} />
          </button>
        )}

        <span className={styles.cardLabel}>
          <Type size={13} />
          کادر متنی
        </span>

        <button
          type="button"
          className={styles.styleToggle}
          aria-label="تنظیم قالب و رنگ کادر"
          aria-expanded={stylePanelOpen}
          title="قالب و رنگ"
          onPointerDown={stopToolbarPointerDown}
          onClick={() => {
            setToolbarOpen(true);
            setStylePanelOpen((open) => !open);
          }}
        >
          <Palette size={14} />
        </button>
        <button
          type="button"
          className={styles.deleteButton}
          aria-label="حذف کادر متنی"
          title="حذف کادر"
          onPointerDown={stopToolbarPointerDown}
          onClick={() => onDelete(pageId, element.id)}
        >
          <Trash2 size={14} />
        </button>
      </header>

      {toolbarOpen && (
        <div className={styles.formatToolbar} aria-label="قالب‌بندی متن">
          <button
            type="button"
            className={activeFormatting?.bold ? styles.activeButton : styles.formatButton}
            aria-label="پررنگ"
            aria-pressed={activeFormatting?.bold ?? false}
            title="پررنگ"
            onPointerDown={stopToolbarPointerDown}
            onClick={() => editor?.chain().focus().toggleBold().run()}
          >
            <Bold size={14} />
          </button>
          <button
            type="button"
            className={activeFormatting?.italic ? styles.activeButton : styles.formatButton}
            aria-label="ایتالیک"
            aria-pressed={activeFormatting?.italic ?? false}
            title="ایتالیک"
            onPointerDown={stopToolbarPointerDown}
            onClick={() => editor?.chain().focus().toggleItalic().run()}
          >
            <Italic size={14} />
          </button>
          <button
            type="button"
            className={activeFormatting?.underline ? styles.activeButton : styles.formatButton}
            aria-label="زیرخط"
            aria-pressed={activeFormatting?.underline ?? false}
            title="زیرخط"
            onPointerDown={stopToolbarPointerDown}
            onClick={() => editor?.chain().focus().toggleUnderline().run()}
          >
            <Underline size={14} />
          </button>
          <button
            type="button"
            className={activeFormatting?.strike ? styles.activeButton : styles.formatButton}
            aria-label="خط‌خورده"
            aria-pressed={activeFormatting?.strike ?? false}
            title="خط‌خورده"
            onPointerDown={stopToolbarPointerDown}
            onClick={() => editor?.chain().focus().toggleStrike().run()}
          >
            <Strikethrough size={14} />
          </button>
          <button
            type="button"
            className={activeFormatting?.highlight ? styles.activeButton : styles.formatButton}
            aria-label="هایلایت"
            aria-pressed={activeFormatting?.highlight ?? false}
            title="هایلایت"
            onPointerDown={stopToolbarPointerDown}
            onClick={() =>
              editor?.chain().focus().toggleHighlight({
                color: "#fff1a8"
              }).run()
            }
          >
            <Highlighter size={14} />
          </button>

          <span className={styles.separator} />

          <button
            type="button"
            className={activeFormatting?.alignRight ? styles.activeButton : styles.formatButton}
            aria-label="راست‌چین"
            aria-pressed={activeFormatting?.alignRight ?? false}
            title="راست‌چین"
            onPointerDown={stopToolbarPointerDown}
            onClick={() => editor?.chain().focus().setTextAlign("right").run()}
          >
            <AlignRight size={14} />
          </button>
          <button
            type="button"
            className={activeFormatting?.alignCenter ? styles.activeButton : styles.formatButton}
            aria-label="وسط‌چین"
            aria-pressed={activeFormatting?.alignCenter ?? false}
            title="وسط‌چین"
            onPointerDown={stopToolbarPointerDown}
            onClick={() => editor?.chain().focus().setTextAlign("center").run()}
          >
            <AlignCenter size={14} />
          </button>
          <button
            type="button"
            className={activeFormatting?.alignLeft ? styles.activeButton : styles.formatButton}
            aria-label="چپ‌چین"
            aria-pressed={activeFormatting?.alignLeft ?? false}
            title="چپ‌چین"
            onPointerDown={stopToolbarPointerDown}
            onClick={() => editor?.chain().focus().setTextAlign("left").run()}
          >
            <AlignLeft size={14} />
          </button>

          <label className={styles.fontSizePicker}>
            <span className={styles.visuallyHidden}>اندازه متن</span>
            <select
              aria-label="اندازه متن"
              value={activeFormatting?.fontSize ?? ""}
              onChange={(event) => {
                const fontSize = event.target.value;
                const command = editor?.chain().focus();

                if (!command) return;

                if (fontSize) {
                  command.setFontSize(fontSize).run();
                } else {
                  command.unsetFontSize().run();
                }
              }}
            >
              <option value="">اندازه</option>
              {activeFormatting?.fontSize &&
                !FONT_SIZE_OPTIONS.some(
                  (option) => option.value === activeFormatting.fontSize
                ) && (
                  <option value={activeFormatting.fontSize}>
                    {activeFormatting.fontSize}
                  </option>
                )}
              {FONT_SIZE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label} پیکسل
                </option>
              ))}
            </select>
          </label>

          <label className={styles.textColorPicker} title="رنگ متن">
            <span>A</span>
            <input
              type="color"
              aria-label="رنگ متن"
              value={activeFormatting?.textColor ?? element.textColor}
              onPointerDown={(event) => event.stopPropagation()}
              onChange={(event) => {
                const color = event.target.value;
                updateElement({ textColor: color });
                editor?.chain().focus().setColor(color).run();
              }}
            />
          </label>
        </div>
      )}

      <div className={styles.editorFrame}>
        <EditorContent editor={editor} className={styles.editor} />
      </div>

      {stylePanelOpen && (
        <div className={styles.stylePanel}>
          <div className={styles.styleSection}>
            <strong>قالب</strong>
            <div className={styles.templateOptions}>
              {TEXT_CARD_TEMPLATES.map((template) => (
                <button
                  type="button"
                  key={template.id}
                  className={
                    element.templateId === template.id
                      ? styles.optionActive
                      : styles.optionButton
                  }
                  aria-pressed={element.templateId === template.id}
                  onPointerDown={stopToolbarPointerDown}
                  onClick={() => changeTemplate(template.id)}
                >
                  {template.label}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.styleSection}>
            <strong>رنگ زمینه</strong>
            <div className={styles.colorOptions}>
              {colorOptions.map((color) => (
                <button
                  type="button"
                  key={color.id}
                  className={
                    element.colorId === color.id
                      ? styles.colorActive
                      : styles.colorButton
                  }
                  aria-label={color.label}
                  aria-pressed={element.colorId === color.id}
                  title={color.label}
                  style={{
                    background:
                      color.id === "transparent"
                        ? "repeating-conic-gradient(#e6e3ec 0% 25%, #fff 0% 50%) 50% / 10px 10px"
                        : color.surface,
                    borderColor: color.border
                  }}
                  onPointerDown={stopToolbarPointerDown}
                  onClick={() => changeColor(color.id)}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
