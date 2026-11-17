import { Ionicons } from "@react-native-vector-icons/ionicons";
import { ComponentProps, ReactNode } from "react";
import { Text, View } from "react-native";

import { fonts, makeStyles, spacing, useTheme } from "@/src/theme";

type Props = {
  icon: ComponentProps<typeof Ionicons>["name"];
  title: string;
  message?: string;
  action?: ReactNode;
  testID: string;
};

export function EmptyState({ icon, title, message, action, testID }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View testID={testID} style={styles.wrap}>
      <View style={styles.circle}>
        <Ionicons name={icon} size={34} color={colors.onSurfaceTertiary} />
      </View>
      <Text style={styles.title}>{title}</Text>
      {!!message && <Text style={styles.message}>{message}</Text>}
      {action}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  wrap: { alignItems: "center", paddingVertical: spacing["2xl"], paddingHorizontal: spacing.xl, gap: spacing.md },
  circle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: c.surfaceTertiary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.sm,
  },
  title: { fontFamily: fonts.bodyBold, fontSize: 18, color: c.onSurface, textAlign: "center" },
  message: { fontFamily: fonts.body, fontSize: 14, color: c.muted, textAlign: "center", lineHeight: 20 },
}));
