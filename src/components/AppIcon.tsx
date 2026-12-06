import { ComponentProps } from "react";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useThemeTokens } from "@/theme";

export type AppIconName = ComponentProps<typeof MaterialCommunityIcons>["name"];

export type AppIconSize = "inline" | "nav" | "header" | "empty";

export function AppIcon({
  name,
  size = "inline",
  color,
}: {
  name: AppIconName;
  size?: AppIconSize;
  color?: string;
}) {
  const tokens = useThemeTokens();
  const px =
    size === "nav"
      ? tokens.sizes.iconNav
      : size === "header"
        ? tokens.sizes.iconHeader
        : size === "empty"
          ? tokens.sizes.iconEmpty
          : tokens.sizes.iconInline;

  return <MaterialCommunityIcons name={name} size={px} color={color ?? tokens.colors.ink} />;
}
