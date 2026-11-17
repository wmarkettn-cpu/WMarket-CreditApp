import { ComponentRef, forwardRef, useState } from "react";
import { Text, TextInput, TextInputProps, View } from "react-native";

import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

type Props = TextInputProps & {
  label: string;
  error?: string;
  hint?: string;
  big?: boolean;
  suffix?: string;
};

export const Field = forwardRef<ComponentRef<typeof TextInput>, Props>(function Field(
  { label, error, hint, big, suffix, style, ...rest },
  ref,
) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View
        style={[
          styles.box,
          rest.multiline && styles.multiBox,
          { borderColor: error ? colors.error : focused ? colors.brandPrimary : colors.border },
        ]}
      >
        <TextInput
          ref={ref}
          placeholderTextColor={colors.muted}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          style={[styles.input, big && styles.big, rest.multiline && styles.multi, style]}
          {...rest}
        />
        {suffix && <Text style={styles.suffix}>{suffix}</Text>}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
});

const useStyles = makeStyles((c) => ({
  wrap: { gap: spacing.sm },
  label: { fontFamily: fonts.bodySemi, fontSize: 14, color: c.onSurfaceTertiary },
  box: {
    minHeight: 56,
    borderRadius: radius.md,
    borderWidth: 1.5,
    backgroundColor: c.surfaceSecondary,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
  },
  multiBox: { alignItems: "flex-start", paddingVertical: spacing.md },
  input: { flex: 1, fontFamily: fonts.body, fontSize: 16, color: c.onSurface, paddingVertical: spacing.md },
  big: { fontFamily: fonts.display, fontSize: 24 },
  multi: { minHeight: 72, textAlignVertical: "top", paddingVertical: 0 },
  suffix: { fontFamily: fonts.displayMedium, fontSize: 18, color: c.muted, marginLeft: spacing.sm },
  error: { fontFamily: fonts.bodySemi, fontSize: 13, color: c.errorText },
  hint: { fontFamily: fonts.body, fontSize: 13, color: c.muted },
}));
