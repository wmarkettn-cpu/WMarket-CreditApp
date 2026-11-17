import { Ionicons } from "@react-native-vector-icons/ionicons";
import { router } from "expo-router";
import { ReactNode } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { fonts, makeStyles, spacing, useTheme } from "@/src/theme";

type Props = { title: string; subtitle?: string; children: ReactNode; testID: string };

export function FormScreen({ title, subtitle, children, testID }: Props) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const top = Platform.OS === "ios" ? spacing.lg : insets.top + spacing.sm;

  return (
    <View testID={testID} style={styles.root}>
      <View style={[styles.header, { paddingTop: top }]}>
        <View style={styles.titles}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {!!subtitle && (
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          )}
        </View>
        <Pressable testID="form-close-button" onPress={() => router.back()} style={styles.close} hitSlop={8}>
          <Ionicons name="close" size={24} color={colors.onSurface} />
        </Pressable>
      </View>
      <KeyboardAwareScrollView
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
      >
        {children}
      </KeyboardAwareScrollView>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  titles: { flex: 1 },
  title: { fontFamily: fonts.bodyXBold, fontSize: 24, color: c.onSurface },
  subtitle: { fontFamily: fonts.body, fontSize: 14, color: c.muted, marginTop: 2 },
  close: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: c.surfaceTertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  content: { paddingHorizontal: spacing.xl, paddingTop: spacing.sm, gap: spacing.xl },
}));
