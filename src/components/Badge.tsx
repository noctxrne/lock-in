import { Tag, TagTone } from "./Tag";

type LegacyTone = "default" | "accent" | "success" | "warning" | "danger" | "purple";

const LEGACY_TO_TAG_TONE: Record<LegacyTone, TagTone> = {
  default: "neutral",
  accent: "brand",
  success: "brand",
  warning: "amber",
  danger: "danger",
  purple: "blue",
};

export function Badge({
  label,
  tone = "default",
  dot = false,
}: {
  label: string;
  tone?: LegacyTone;
  dot?: boolean;
}) {
  return <Tag label={label} tone={LEGACY_TO_TAG_TONE[tone]} dot={dot} />;
}
