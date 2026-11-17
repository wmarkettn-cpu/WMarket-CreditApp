import { Ionicons } from "@react-native-vector-icons/ionicons";
import { Pressable, Text, View } from "react-native";

import { formatDate, formatDayLabel, shiftISO, todayISO } from "@/src/format";
import { tap } from "@/src/haptics";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";

type Props = { label?: string; value: string; onChange: (iso: string) => void; testID: string };

export function DateField({ label = "Date", value, onChange, testID }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const isToday = value === todayISO();
  const step = (d: number) => {
    tap();
    onChange(shiftISO(value, d));
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.box} testID={testID}>
        <Pressable testID={`${testID}-prev`} onPress={() => step(-1)} style={styles.arrow} hitSlop={6}>
          <Ionicons name="chevron-back" size={22} color={colors.onSurface} />
        </Pressable>
        <View style={styles.center}>
          <Text style={styles.day} numberOfLines={1}>
            {formatDayLabel(value)}
          </Text>
          <Text testID={`${testID}-value`} style={styles.date}>
            {formatDate(value)}
          </Text>
        </View>
        <Pressable
          testID={`${testID}-next`}
          onPress={() => step(1)}
          style={[styles.arrow, isToday && styles.disabled]}
          disabled={isToday}
          hitSlop={6}
        >
          <Ionicons name="chevron-forward" size={22} color={colors.onSurface} />
        </Pressable>
      </View>
      {!isToday && (
        <Pressable testID={`${testID}-today`} onPress={() => onChange(todayISO())} hitSlop={8}>
          <Text style={styles.reset}>Revenir à aujourd&apos;hui</Text>
        </Pressable>
      )}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  wrap: { gap: spacing.sm },
  label: { fontFamily: fonts.bodySemi, fontSize: 14, color: c.onSurfaceTertiary },
  box: {
    minHeight: 56,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: c.border,
    backgroundColor: c.surfaceSecondary,
    flexDirection: "row",
    alignItems: "center",
  },
  arrow: { width: 52, height: 56, alignItems: "center", justifyContent: "center" },
  disabled: { opacity: 0.25 },
  center: { flex: 1, alignItems: "center" },
  day: { fontFamily: fonts.bodyBold, fontSize: 15, color: c.onSurface, textTransform: "capitalize" },
  date: { fontFamily: fonts.displayMedium, fontSize: 13, color: c.muted },
  reset: { fontFamily: fonts.bodySemi, fontSize: 13, color: c.onSurfaceTertiary, textDecorationLine: "underline" },
}));
