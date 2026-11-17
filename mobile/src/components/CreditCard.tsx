import { Ionicons } from "@react-native-vector-icons/ionicons";
import { Pressable, Text, View } from "react-native";

import { formatDate, formatDT } from "@/src/format";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { CreditItem } from "@/src/types";

type Props = {
  credit: CreditItem;
  onAdvance: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onDeleteAdvance: (advanceId: string) => void;
};

export function CreditCard({ credit, onAdvance, onEdit, onDelete, onDeleteAdvance }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const pct = credit.price > 0 ? Math.min(1, credit.total_avance / credit.price) : 0;

  return (
    <View testID={`credit-card-${credit.id}`} style={styles.card}>
      <View style={styles.top}>
        <View style={styles.flex}>
          <Text style={styles.article} numberOfLines={2}>
            {credit.article}
          </Text>
          <Text style={styles.date}>{formatDate(credit.date)}</Text>
        </View>
        <View
          testID={`credit-status-${credit.id}`}
          style={[styles.badge, { backgroundColor: credit.paid ? colors.successSoft : colors.warningSoft }]}
        >
          <Ionicons name={credit.paid ? "checkmark-circle" : "time"} size={14} color={credit.paid ? colors.successText : colors.warningText} />
          <Text style={[styles.badgeText, { color: credit.paid ? colors.successText : colors.warningText }]}>
            {credit.paid ? "Payé" : "Non payé"}
          </Text>
        </View>
      </View>

      <View style={styles.amounts}>
        <Amount label="Prix" value={formatDT(credit.price)} testID={`credit-price-${credit.id}`} />
        <Amount label="Avancé" value={formatDT(credit.total_avance)} color={colors.successText} testID={`credit-avance-${credit.id}`} />
        <Amount
          label="Reste"
          value={formatDT(credit.reste)}
          color={credit.paid ? colors.successText : colors.warningText}
          testID={`credit-reste-${credit.id}`}
          strong
        />
      </View>

      <View style={styles.bar}>
        <View style={[styles.barFill, { width: `${pct * 100}%`, backgroundColor: colors.success }]} />
      </View>

      {credit.advances.length > 0 && (
        <View style={styles.advances}>
          {credit.advances.map((a) => (
            <View key={a.id} style={styles.advRow} testID={`advance-row-${a.id}`}>
              <Ionicons name="arrow-down-circle" size={16} color={colors.successText} />
              <Text style={styles.advDate}>{formatDate(a.date)}</Text>
              <Text style={styles.advNote} numberOfLines={1}>
                {a.note}
              </Text>
              <Text style={styles.advAmount}>{formatDT(a.amount)}</Text>
              <Pressable testID={`advance-delete-${a.id}`} onPress={() => onDeleteAdvance(a.id)} hitSlop={10} style={styles.advDel}>
                <Ionicons name="close" size={16} color={colors.muted} />
              </Pressable>
            </View>
          ))}
        </View>
      )}

      <View style={styles.actions}>
        {!credit.paid && (
          <Pressable testID={`credit-add-advance-${credit.id}`} onPress={onAdvance} style={({ pressed }) => [styles.advBtn, pressed && styles.pressed]}>
            <Ionicons name="add" size={18} color={colors.onSuccess} />
            <Text style={styles.advBtnText}>Avance</Text>
          </Pressable>
        )}
        <View style={styles.flex} />
        <Pressable testID={`credit-edit-${credit.id}`} onPress={onEdit} style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}>
          <Ionicons name="create-outline" size={20} color={colors.onSurfaceTertiary} />
        </Pressable>
        <Pressable testID={`credit-delete-${credit.id}`} onPress={onDelete} style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}>
          <Ionicons name="trash-outline" size={20} color={colors.errorText} />
        </Pressable>
      </View>
    </View>
  );
}

function Amount({ label, value, color, strong, testID }: { label: string; value: string; color?: string; strong?: boolean; testID: string }) {
  const styles = useStyles();
  return (
    <View style={styles.flex}>
      <Text style={styles.amountLabel}>{label}</Text>
      <Text testID={testID} style={[styles.amountValue, strong && styles.amountStrong, color ? { color } : null]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  card: { backgroundColor: c.surfaceSecondary, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  top: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
  flex: { flex: 1 },
  article: { fontFamily: fonts.bodyBold, fontSize: 17, color: c.onSurface },
  date: { fontFamily: fonts.body, fontSize: 13, color: c.muted, marginTop: 2 },
  badge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.pill },
  badgeText: { fontFamily: fonts.bodyBold, fontSize: 12 },
  amounts: { flexDirection: "row", gap: spacing.sm },
  amountLabel: { fontFamily: fonts.body, fontSize: 12, color: c.muted },
  amountValue: { fontFamily: fonts.displayMedium, fontSize: 15, color: c.onSurface },
  amountStrong: { fontFamily: fonts.display, fontSize: 17 },
  bar: { height: 6, borderRadius: 3, backgroundColor: c.surfaceTertiary, overflow: "hidden" },
  barFill: { height: 6, borderRadius: 3 },
  advances: { gap: spacing.xs, paddingTop: spacing.xs, borderTopWidth: 1, borderTopColor: c.divider },
  advRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 32 },
  advDate: { fontFamily: fonts.displayMedium, fontSize: 13, color: c.onSurfaceTertiary },
  advNote: { flex: 1, fontFamily: fonts.body, fontSize: 12, color: c.muted },
  advAmount: { fontFamily: fonts.display, fontSize: 14, color: c.successText },
  advDel: { width: 28, height: 28, alignItems: "center", justifyContent: "center" },
  actions: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  advBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: c.successText,
    paddingHorizontal: spacing.lg,
    height: 44,
    borderRadius: radius.md,
  },
  advBtnText: { fontFamily: fonts.bodyBold, fontSize: 15, color: c.onSuccess },
  iconBtn: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: c.surface, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.75 },
}));
