import styles from "./AudioWaveform.module.css";

interface AudioWaveformProps {
  seed?: string;
  progress?: number;
  bars?: number;
  color?: string;
}

export function AudioWaveform({
  seed = "inkora",
  progress = 0,
  bars = 36,
  color = "#796DE4"
}: AudioWaveformProps) {
  let hash = 0;

  for (let i = 0; i < seed.length; i += 1) {
    hash = (
      (hash << 5) -
      hash +
      seed.charCodeAt(i)
    ) | 0;
  }

  const heights = Array.from(
    { length: bars },
    (_, index) => {
      const value = Math.abs(
        Math.sin(hash * 0.0001 + index * 1.73) *
        Math.cos(index * 0.41)
      );

      return 18 + value * 82;
    }
  );

  return (
    <div
      className={styles.waveform}
      role="img"
      aria-label="نمایش بصری موج صوتی"
    >
      {heights.map((height, index) => (
        <span
          key={index}
          style={{
            height: `${height}%`,
            backgroundColor:
              index / heights.length <= progress
                ? color
                : `${color}48`
          }}
        />
      ))}
    </div>
  );
}