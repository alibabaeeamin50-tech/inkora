import {
  useMemo,
  useState
} from "react";

import {
  X,
  Search,
  Check,
  Plus
} from "lucide-react";

import {
  ICON_CATALOG,
  ICON_CATEGORIES
} from "../data/iconCatalog";

import {
  ICON_COLORS
} from "../data/iconColors";

import {
  ICON_ANIMATIONS
} from "../data/iconAnimations";

import { IconGlyph } from "./IconGlyph";

import { useDialogAccessibility } from "../../../shared/hooks/useDialogAccessibility";

import styles from "./IconPickerDialog.module.css";

export interface IconPickerSelection {
  iconName: string;
  color: string;
  animation: string;
}

interface IconPickerDialogProps {
  initialSelection?: IconPickerSelection;
  onClose: () => void;
  onSelect: (
    selection: IconPickerSelection
  ) => void;
}

export function IconPickerDialog({
  initialSelection,
  onClose,
  onSelect
}: IconPickerDialogProps) {
  const dialogRef =
    useDialogAccessibility<HTMLElement>(true, onClose);

  const [category, setCategory] =
    useState("all");

  const [search, setSearch] =
    useState("");

  const [selectedIcon, setSelectedIcon] =
    useState<string | null>(initialSelection?.iconName ?? null);

  const [selectedColor, setSelectedColor] =
    useState<string>(
      initialSelection?.color ?? ICON_COLORS[5]
    );

  const [selectedAnimation, setSelectedAnimation] =
    useState(initialSelection?.animation ?? "none");

  const [visibleCount, setVisibleCount] =
    useState(48);

  const filteredIcons = useMemo(() => {
    const query = search.trim().toLowerCase();

    return ICON_CATALOG.filter((item) => {
      const matchesCategory =
        category === "all" ||
        item.category === category;

      const matchesSearch =
        !query ||
        item.name.toLowerCase().includes(query);

      return matchesCategory && matchesSearch;
    });
  }, [category, search]);

  const visibleIcons = filteredIcons.slice(
    0,
    visibleCount
  );

  const hasMore =
    visibleIcons.length < filteredIcons.length;

  const handleCategoryChange = (next: string) => {
    setCategory(next);
    setVisibleCount(48);
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setVisibleCount(48);
  };

  const handleConfirm = () => {
    if (!selectedIcon) return;

    onSelect({
      iconName: selectedIcon,
      color: selectedColor,
      animation: selectedAnimation
    });
  };

  const selectedLabel =
    selectedIcon?.replaceAll("-", " ") ??
    "آیکونی انتخاب نشده";

  return (
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        ref={dialogRef}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="icon-picker-title"
        dir="rtl"
      >
        <header className={styles.header}>
          <div>
            <h2 id="icon-picker-title">
              {initialSelection ? "ویرایش آیکون" : "بانک آیکون INKORA"}
            </h2>

            <p>
              آیکون موردنظرت را انتخاب و شخصی‌سازی کن.
            </p>
          </div>

          <button
            type="button"
            className={styles.closeButton}
            onClick={onClose}
            aria-label="بستن پنجره"
          >
            <X size={20} />
          </button>
        </header>

        <div className={styles.searchBox}>
          <Search size={18} />

          <input
            value={search}
            onChange={(event) =>
              handleSearchChange(event.target.value)
            }
            placeholder="جستجوی آیکون..."
            autoFocus
          />

          <span>
            {filteredIcons.length.toLocaleString("fa-IR")}
          </span>
        </div>

        <nav className={styles.categories}>
          <button
            type="button"
            className={
              category === "all"
                ? styles.activeCategory
                : ""
            }
            onClick={() => handleCategoryChange("all")}
          >
            همه
          </button>

          {ICON_CATEGORIES.map((item) => (
            <button
              type="button"
              key={item.id}
              className={
                category === item.id
                  ? styles.activeCategory
                  : ""
              }
              onClick={() =>
                handleCategoryChange(item.id)
              }
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className={styles.iconArea}>
          {visibleIcons.length > 0 ? (
            <div className={styles.iconGrid}>
              {visibleIcons.map((item) => {
                const active =
                  selectedIcon === item.name;

                return (
                  <button
                    type="button"
                    key={item.name}
                    className={`${styles.iconTile} ${
                      active ? styles.selectedTile : ""
                    }`}
                    onClick={() =>
                      setSelectedIcon(item.name)
                    }
                    aria-pressed={active}
                    title={item.name}
                  >
                    <IconGlyph
                      name={item.name}
                      color={active ? selectedColor : "#625E76"}
                      size={25}
                    />

                    <span>
                      {item.name.replaceAll("-", " ")}
                    </span>

                    {active && (
                      <Check
                        size={13}
                        className={styles.tileCheck}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className={styles.empty}>
              آیکونی با این مشخصات پیدا نشد.
            </div>
          )}

          {hasMore && (
            <button
              type="button"
              className={styles.loadMore}
              onClick={() =>
                setVisibleCount((value) => value + 48)
              }
            >
              نمایش آیکون‌های بیشتر
            </button>
          )}
        </div>

        <div className={styles.customization}>
          <div className={styles.preview}>
            <div className={styles.previewIcon}>
              {selectedIcon ? (
                <IconGlyph
                  name={selectedIcon}
                  color={selectedColor}
                  animation={selectedAnimation}
                  size={46}
                />
              ) : (
                <span className={styles.previewPlaceholder}>
                  ✦
                </span>
              )}
            </div>

            <div className={styles.previewInfo}>
              <strong>{selectedLabel}</strong>
              <span>پیش‌نمایش آیکون</span>
            </div>
          </div>

          <div className={styles.colorSection}>
            <div className={styles.sectionHeading}>
              <strong>رنگ آیکون</strong>
              <span>{selectedColor.toUpperCase()}</span>
            </div>

            <div className={styles.colorGrid}>
              {ICON_COLORS.map((color) => (
                <button
                  type="button"
                  key={color}
                  className={`${styles.colorButton} ${
                    selectedColor === color
                      ? styles.selectedColor
                      : ""
                  }`}
                  style={{
                    backgroundColor: color
                  }}
                  onClick={() =>
                    setSelectedColor(color)
                  }
                  title={color}
                  aria-label={`رنگ ${color}`}
                  aria-pressed={selectedColor === color}
                />
              ))}
            </div>
          </div>

          <div className={styles.animationSection}>
            <label htmlFor="icon-animation">
              حالت حرکت
            </label>

            <select
              id="icon-animation"
              value={selectedAnimation}
              onChange={(event) =>
                setSelectedAnimation(event.target.value)
              }
            >
              {ICON_ANIMATIONS.map((animation) => (
                <option
                  value={animation.id}
                  key={animation.id}
                >
                  {animation.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <footer className={styles.footer}>
          <span>
            {selectedIcon
              ? initialSelection
                ? "آماده ذخیره تغییرها"
                : "آماده افزودن به صفحه"
              : "ابتدا یک آیکون انتخاب کن"}
          </span>

          <div>
            <button
              type="button"
              className={styles.cancelButton}
              onClick={onClose}
            >
              انصراف
            </button>

            <button
              type="button"
              className={styles.confirmButton}
              onClick={handleConfirm}
              disabled={!selectedIcon}
            >
              <Plus size={17} />
              {initialSelection ? "ذخیره تغییرها" : "افزودن به صفحه"}
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}