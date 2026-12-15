import styles from "./BrandMark.module.css";

interface BrandMarkProps {
  compact?: boolean;
}

export function BrandMark({
  compact = false
}: BrandMarkProps) {
  return (
    <div className={styles.brand}>
      <div className={styles.symbol}>I</div>

      {!compact && (
        <div className={styles.label}>
          <strong>INKORA</strong>
          <span>Creative Workspace</span>
        </div>
      )}
    </div>
  );
}
