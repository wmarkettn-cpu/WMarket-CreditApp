import { Ionicons } from "@react-native-vector-icons/ionicons";
import { ComponentProps } from "react";
import { Text, View } from "react-native";

import { formatDate, formatDT, formatTime } from "@/src/format";
import { fonts, makeStyles, spacing, ThemeColors, useTheme } from "@/src/theme";
import { EventItem } from "@/src/types";

type IconName = ComponentProps<typeof Ionicons>["name"];

function describe(e: EventItem, c: ThemeColors): { label: string; icon: IconName; color: string; bg: string; sign: string } {
  switch (e.type) {
    case "credit_added":
      return { label: "Crédit ajouté", icon: "cart", color: c.warningText, bg: c.warningSoft, sign: "+" };
    case "advance_added":
      return {
        label: e.details.startsWith("Paiement global") ? "Paiement global" : "Avance enregistrée",
        icon: "cash",
        color: c.successText,
        bg: c.successSoft,
        sign: "−",
      };
    case "credit_edited":
      return { label: "Crédit modifié", icon: "create", color: c.onSurfaceTertiary, bg: c.surfaceTertiary, sign: "" };
    case "credit_deleted":
      return { label: "Crédit supprimé", icon: "trash", color: c.errorText, bg: c.errorSoft, sign: "" };
    case "advance_deleted":
      return { label: "Avance supprimée", icon: "trash", color: c.errorText, bg: c.errorSoft, sign: "" };
    case "reminder_sent":
      return { label: "Rappel WhatsApp envoyé", icon: "logo-whatsapp", color: c.successText, bg: c.successSoft, sign: "" };
    case "client_created":
      return { label: "Client ajouté", icon: "person-add", color: c.onSurfaceTertiary, bg: c.surfaceTertiary, sign: "" };
    case "client_edited":
      return { label: "Client modifié", icon: "person", color: c.onSurfaceTertiary, bg: c.surfaceTertiary, sign: "" };
    default:
      return { label: "Client supprimé", icon: "person-remove", color: c.errorText, bg: c.errorSoft, sign: "" };
  }
}

export function EventRow({ event, showClient = true }: { event: EventItem; showClient?: boolean }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const d = describe(event, colors);
  const hasAmount = event.amount > 0 && !event.type.startsWith("client");
  const sub = [showClient ? event.client_name : null, event.article || null].filter(Boolean).join(" · ");
  const extra = event.type === "advance_added" && event.details === "Paiement global" ? "" : event.details;

  return (
    <View testID={`event-row-${event.id}`} style={styles.row}>
      <View style={[styles.icon, { backgroundColor: d.bg }]}>
        <Ionicons name={d.icon} size={18} color={d.color} />
      </View>
      <View style={styles.body}>
        <Text style={styles.label} numberOfLines={1}>
          {d.label}
        </Text>
        {!!sub && (
          <Text style={styles.sub} numberOfLines={1}>
            {sub}
          </Text>
        )}
        {!!extra && (
          <Text style={styles.details} numberOfLines={2}>
            {extra}
          </Text>
        )}
      </View>
      <View style={styles.right}>
        {hasAmount && (
          <Text testID={`event-amount-${event.id}`} style={[styles.amount, { color: d.color }]}>
            {d.sign}
            {formatDT(event.amount)}
          </Text>
        )}
        <Text style={styles.time}>
          {formatDate(event.date)} · {formatTime(event.created_at)}
        </Text>
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.md },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  body: { flex: 1, gap: 2 },
  label: { fontFamily: fonts.bodyBold, fontSize: 15, color: c.onSurface },
  sub: { fontFamily: fonts.body, fontSize: 13, color: c.onSurfaceTertiary },
  details: { fontFamily: fonts.body, fontSize: 12, color: c.muted },
  right: { alignItems: "flex-end", gap: 2, maxWidth: "45%" },
  amount: { fontFamily: fonts.display, fontSize: 16 },
  time: { fontFamily: fonts.body, fontSize: 11, color: c.muted },
}));
