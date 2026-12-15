export type IconAnimationFamily =
  | "pulse"
  | "bounce"
  | "swing"
  | "spin"
  | "shake"
  | "float"
  | "heartbeat"
  | "wobble"
  | "tada"
  | "flicker";

const families: Array<{
  id: IconAnimationFamily;
  label: string;
}> = [
  { id: "pulse", label: "ضربان" },
  { id: "bounce", label: "پرش" },
  { id: "swing", label: "تاب خوردن" },
  { id: "spin", label: "چرخش" },
  { id: "shake", label: "لرزش" },
  { id: "float", label: "شناور" },
  { id: "heartbeat", label: "تپش قلب" },
  { id: "wobble", label: "تکان نرم" },
  { id: "tada", label: "تأکیدی" },
  { id: "flicker", label: "چشمک" }
];

const speeds = [
  { id: "slow", label: "خیلی آرام", duration: "2.4s" },
  { id: "calm", label: "آرام", duration: "1.8s" },
  { id: "normal", label: "معمولی", duration: "1.2s" },
  { id: "fast", label: "سریع", duration: "0.85s" },
  { id: "very-fast", label: "خیلی سریع", duration: "0.55s" }
] as const;

export interface IconAnimationPreset {
  id: string;
  label: string;
  family: IconAnimationFamily | null;
  duration: string;
}

export const ICON_ANIMATIONS: IconAnimationPreset[] = [
  {
    id: "none",
    label: "بدون انیمیشن",
    family: null,
    duration: "0s"
  },

  ...families.flatMap((family) =>
    speeds.map((speed) => ({
      id: `${family.id}-${speed.id}`,
      label: `${family.label} - ${speed.label}`,
      family: family.id,
      duration: speed.duration
    }))
  )
];

export function getIconAnimation(
  id?: string
): IconAnimationPreset {
  return (
    ICON_ANIMATIONS.find((item) => item.id === id) ??
    ICON_ANIMATIONS[0]
  );
}