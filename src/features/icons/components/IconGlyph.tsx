import {
  lazy,
  Suspense,
  useMemo,
  type CSSProperties
} from "react";

import dynamicIconImports from
  "lucide-react/dynamicIconImports";

import {
  getIconAnimation
} from "../data/iconAnimations";

import styles from "./IconGlyph.module.css";

interface IconGlyphProps {
  name: string;
  color?: string;
  animation?: string;
  size?: number | string;
}

export function IconGlyph({
  name,
  color = "#6757E8",
  animation = "none",
  size = 32
}: IconGlyphProps) {
  const loader =
    dynamicIconImports[
      name as keyof typeof dynamicIconImports
    ];

  const LazyIcon = useMemo(
    () => loader ? lazy(loader) : null,
    [loader]
  );

  const motion = getIconAnimation(animation);

  const rootStyle = {
    width: size,
    height: size,
    color,
    "--icon-duration": motion.duration
  } as CSSProperties;

  const className = [
    styles.root,
    motion.family ? styles.animated : "",
    motion.family ? styles[motion.family] : ""
  ].filter(Boolean).join(" ");

  if (!LazyIcon) {
    return (
      <span
        className={styles.fallback}
        style={rootStyle}
        title="آیکون در دسترس نیست"
      >
        ◇
      </span>
    );
  }

  return (
    <span
      className={className}
      style={rootStyle}
      aria-hidden="true"
    >
      <Suspense
        fallback={
          <span className={styles.loading} />
        }
      >
        <LazyIcon
          size="100%"
          color="currentColor"
          strokeWidth={2}
          className={styles.svg}
        />
      </Suspense>
    </span>
  );
}