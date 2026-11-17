// Design tokens for WMarket Crédits. Light theme only.
// Keys match the "color" block of /app/design_guidelines.json.

import { useMemo } from "react";
import { Appearance, StyleSheet, useColorScheme } from "react-native";

export type ColorScheme = "light" | "dark";

const light = {
  surface: "#F2F2F7",
  onSurface: "#1C1C1E",
  surfaceSecondary: "#FFFFFF",
  onSurfaceSecondary: "#1C1C1E",
  surfaceTertiary: "#E5E5EA",
  onSurfaceTertiary: "#3A3A3C",
  surfaceInverse: "#2C2C2E",
  onSurfaceInverse: "#FFFFFF",
  muted: "#8E8E93",

  brand: "#1C1C1E",
  onBrand: "#FFFFFF",
  brandPrimary: "#1C1C1E",
  onBrandPrimary: "#FFFFFF",
  brandSecondary: "#3A3A3C",
  onBrandSecondary: "#FFFFFF",
  brandTertiary: "#E5E5EA",
  onBrandTertiary: "#1C1C1E",

  success: "#34C759",
  onSuccess: "#FFFFFF",
  warning: "#FF9500",
  onWarning: "#FFFFFF",
  error: "#FF3B30",
  onError: "#FFFFFF",
  info: "#3A3A3C",
  onInfo: "#FFFFFF",

  // Legible text variants of status colors on white, and soft fills
  successText: "#248A3D",
  successSoft: "#E7F8EC",
  warningText: "#C93400",
  warningSoft: "#FFF1E0",
  errorText: "#D70015",
  errorSoft: "#FFEBEA",
  overlay: "rgba(0,0,0,0.4)",

  border: "#E5E5EA",
  borderStrong: "#C7C7CC",
  divider: "#E5E5EA",
};

export type ThemeColors = typeof light;

export const fonts = {
  display: "SpaceGrotesk-Bold",
  displayMedium: "SpaceGrotesk-Medium",
  body: "Jakarta-Regular",
  bodySemi: "Jakarta-SemiBold",
  bodyBold: "Jakarta-Bold",
  bodyXBold: "Jakarta-ExtraBold",
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, "2xl": 32, "3xl": 48 };
export const radius = { sm: 6, md: 12, lg: 20, pill: 999 };

export const defaultScheme = "light" satisfies ColorScheme;

export const themes: { light: ThemeColors; dark?: ThemeColors } = { light };

export function setColorScheme(scheme: ColorScheme | null) {
  Appearance.setColorScheme?.(scheme ?? "unspecified");
}

setColorScheme?.(themes.dark ? null : defaultScheme);

export const colors = light;

export function useTheme(): { scheme: ColorScheme; colors: ThemeColors } {
  const system = useColorScheme();
  const scheme: ColorScheme = (system === "light" || system === "dark") && themes[system] ? system : defaultScheme;
  return { scheme, colors: themes[scheme] ?? themes.light };
}

export function makeStyles<T extends StyleSheet.NamedStyles<T> | StyleSheet.NamedStyles<any>>(
  factory: (colors: ThemeColors) => T & StyleSheet.NamedStyles<any>,
): () => T {
  return function useStyles(): T {
    const { colors } = useTheme();
    return useMemo(() => StyleSheet.create(factory(colors)), [colors]);
  };
}
