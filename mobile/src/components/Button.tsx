import { Ionicons } from "@react-native-vector-icons/ionicons";
import { ComponentProps } from "react";
import { ActivityIndicator, Pressable, StyleProp, Text, ViewStyle } from "react-native";

import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

type Variant = "primary" | "success" | "secondary" | "danger" | "whatsapp";

type Props = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: ComponentProps<typeof Ionicons>["name"];
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID: string;
};

export function Button({ label, onPress, variant = "primary", icon, loading, disabled, style, testID }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const palette = {
    primary: { bg: colors.brandPrimary, fg: colors.onBrandPrimary },
    success: { bg: colors.successText, fg: colors.onSuccess },
    secondary: { bg: colors.surfaceTertiary, fg: colors.onSurface },
    danger: { bg: colors.error, fg: colors.onError },
    // WhatsApp brand color, identical in every theme
    whatsapp: { bg: "#1FA855", fg: "#FFFFFF" },
  }[variant];
  const inactive = disabled || loading;

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={inactive}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: palette.bg, opacity: disabled ? 0.4 : pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={20} color={palette.fg} />}
          <Text style={[styles.label, { color: palette.fg }]} numberOfLines={1}>
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const useStyles = makeStyles(() => ({
  btn: {
    minHeight: 54,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  label: { fontFamily: fonts.bodyBold, fontSize: 16 },
}));
