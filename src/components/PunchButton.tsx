import { ComponentProps } from "react";
import { AppIconName } from "./AppIcon";
import { Button } from "./Button";

const FEATHER_TO_MCI: Record<string, AppIconName> = {
  "log-in": "login",
  "log-out": "logout",
  play: "play-outline",
  coffee: "coffee-outline",
  plus: "plus",
  calendar: "calendar-month-outline",
  target: "target",
  save: "check",
  download: "download-outline",
  upload: "upload-outline",
  "refresh-cw": "refresh",
  check: "check",
  clock: "clock-outline",
  "arrow-right": "arrow-right",
};

export function PunchButton({
  label,
  variant = "primary",
  onPress,
  disabled,
  icon,
  size = "regular",
}: {
  label: string;
  variant?: "primary" | "secondary" | "danger";
  onPress: () => void;
  disabled?: boolean;
  icon?: string;
  size?: "regular" | "compact";
}) {
  const mappedVariant: ComponentProps<typeof Button>["variant"] =
    variant === "danger" ? "dangerText" : variant;
  const mappedIcon = icon ? FEATHER_TO_MCI[icon] ?? (icon as AppIconName) : undefined;

  return (
    <Button
      label={label}
      variant={mappedVariant}
      size={size}
      icon={mappedIcon}
      onPress={onPress}
      disabled={disabled}
      flex
    />
  );
}
