import type { LucideIcon } from "lucide-react";

import styles from "./FeatureCard.module.css";

interface FeatureCardProps {
  title: string;
  description: string;
  icon: LucideIcon;
  color: string;
}

export function FeatureCard({
  title,
  description,
  icon: Icon,
  color
}: FeatureCardProps) {
  return (
    <article className={styles.card}>
      <div
        className={styles.icon}
        style={{ "--card-color": color } as React.CSSProperties}
      >
        <Icon size={21} strokeWidth={1.8} />
      </div>

      <h3>{title}</h3>

      <p>{description}</p>
    </article>
  );
}
