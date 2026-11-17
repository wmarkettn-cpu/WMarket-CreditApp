import { Ionicons } from "@react-native-vector-icons/ionicons";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { router } from "expo-router";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api";
import { Button } from "@/src/components/Button";
import { EventRow } from "@/src/components/EventRow";
import { formatDayLabel, formatDT, isoToDate, todayISO } from "@/src/format";
import { useSettings } from "@/src/settings";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { Dashboard } from "@/src/types";

export default function HomeScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const q = useQuery({ queryKey: ["dashboard"], queryFn: () => api<Dashboard>(`/dashboard?today=${todayISO()}`) });
  const d = q.data;
  const settings = useSettings();

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.md }]}>
        <View style={styles.flex}>
          <Text style={styles.date}>{formatDayLabel(todayISO())}</Text>
          <Text testID="home-shop-name" style={styles.title} numberOfLines={1} adjustsFontSizeToFit>
            {settings.data?.shop_name ?? "WMarket"}
          </Text>
        </View>
        <Pressable testID="home-settings-button" onPress={() => router.push("/settings")} style={styles.badge} hitSlop={6}>
          <Ionicons name="settings-outline" size={22} color={colors.onBrandPrimary} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor={colors.muted} />}
      >
        <Animated.View entering={FadeInDown.duration(350)} style={styles.hero} testID="home-hero-card">
          <Text style={styles.heroLabel}>Total reste à encaisser</Text>
          {q.isLoading ? (
            <ActivityIndicator color={colors.onSurfaceInverse} style={styles.heroLoader} />
          ) : q.isError ? (
            <View style={styles.heroError}>
              <Text style={styles.heroSub}>Impossible de charger les données.</Text>
              <Button testID="home-retry-button" label="Réessayer" variant="secondary" onPress={() => q.refetch()} />
            </View>
          ) : (
            <>
              <Text
                testID="home-total-reste"
                style={[styles.heroAmount, { color: d && d.total_reste > 0 ? colors.warning : colors.success }]}
                adjustsFontSizeToFit
                numberOfLines={1}
              >
                {formatDT(d?.total_reste ?? 0)}
              </Text>
              <View style={styles.heroRow}>
                <View style={styles.pill}>
                  <Ionicons name="people" size={14} color={colors.onSurfaceInverse} />
                  <Text testID="home-clients-with-debt" style={styles.pillText}>
                    {d?.clients_with_debt ?? 0} client{(d?.clients_with_debt ?? 0) > 1 ? "s" : ""} avec crédit
                  </Text>
                </View>
                <Text style={styles.heroSub}>sur {d?.clients_count ?? 0} au total</Text>
              </View>
              {d?.total_reste === 0 && <Text style={styles.heroSub}>Aucun crédit en cours</Text>}
            </>
          )}
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(40).duration(350)} style={styles.statsRow}>
          <View style={styles.stat}>
            <Text style={styles.statLabel}>Encaissé ce mois</Text>
            <Text testID="home-month-collections" style={[styles.statValue, { color: colors.successText }]} numberOfLines={1} adjustsFontSizeToFit>
              {formatDT(d?.month_collections ?? 0)}
            </Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statLabel}>Clients débiteurs</Text>
            <Text testID="home-debtors-count" style={[styles.statValue, { color: colors.warningText }]}>
              {d?.clients_with_debt ?? 0}
            </Text>
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(80).duration(350)} style={styles.actions}>
          <QuickAction testID="home-new-client-button" icon="person-add" label="Nouveau client" onPress={() => router.push("/client-form")} />
          <QuickAction testID="home-new-credit-button" icon="cart" label="Nouveau crédit" onPress={() => router.push("/credit-form")} />
        </Animated.View>

        <Pressable
          testID="home-reminders-button"
          onPress={() => router.push("/reminders")}
          style={({ pressed }) => [styles.remBanner, pressed && styles.pressed]}
        >
          <View style={styles.remIcon}>
            <Ionicons name="logo-whatsapp" size={22} color="#FFFFFF" />
          </View>
          <View style={styles.flex}>
            <Text style={styles.remTitle}>Rappels groupés</Text>
            <Text testID="home-reminders-count" style={styles.remSub}>
              {d?.reminders_due
                ? `${d.reminders_due} client${d.reminders_due > 1 ? "s" : ""} à relancer sur WhatsApp (+30 jours)`
                : "Aucun client à relancer sur WhatsApp"}
              {d?.reminders_no_phone ? ` · ${d.reminders_no_phone} sans téléphone` : ""}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.muted} />
        </Pressable>

        {d && d.top_debtors.length > 0 && (
          <Animated.View entering={FadeInDown.delay(120).duration(350)} style={styles.section}>
            <Text style={styles.sectionTitle}>Ils doivent le plus</Text>
            <View style={styles.card} testID="home-top-debtors">
              {d.top_debtors.map((t, i) => (
                <Pressable
                  key={t.id}
                  testID={`home-top-debtor-${t.id}`}
                  onPress={() => router.push(`/client/${t.id}`)}
                  style={({ pressed }) => [styles.topRow, i > 0 && styles.divider, pressed && styles.pressed]}
                >
                  <Text style={styles.rank}>{i + 1}</Text>
                  <View style={styles.flex}>
                    <Text style={styles.topName} numberOfLines={1}>
                      {t.name}
                    </Text>
                    {!!t.phone && <Text style={styles.topPhone}>{t.phone}</Text>}
                  </View>
                  <Text style={styles.topReste}>{formatDT(t.reste)}</Text>
                  <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                </Pressable>
              ))}
            </View>
          </Animated.View>
        )}

        {d && (
          <Animated.View entering={FadeInDown.delay(140).duration(350)} style={styles.section}>
            <Text style={styles.sectionTitle}>Encaissements · 6 mois</Text>
            <MonthlyChart data={d.monthly} />
          </Animated.View>
        )}

        <Animated.View entering={FadeInDown.delay(160).duration(350)} style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Activité récente</Text>
            <Pressable testID="home-see-history-button" onPress={() => router.push("/historique")} hitSlop={10}>
              <Text style={styles.link}>Tout voir</Text>
            </Pressable>
          </View>
          <View style={styles.card}>
            {d && d.recent_events.length === 0 ? (
              <Text style={styles.empty}>Aucune activité pour le moment. Ajoutez votre premier client.</Text>
            ) : (
              d?.recent_events.map((e, i) => (
                <View key={e.id} style={i > 0 && styles.divider}>
                  <EventRow event={e} />
                </View>
              ))
            )}
          </View>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

function MonthlyChart({ data }: { data: Dashboard["monthly"] }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const max = Math.max(...data.map((m) => m.total), 1);
  const total = data.reduce((s, m) => s + m.total, 0);
  return (
    <View style={styles.chartCard} testID="home-monthly-chart">
      <View style={styles.chart}>
        {data.map((m, i) => {
          const current = i === data.length - 1;
          const label = format(isoToDate(`${m.month}-01`), "MMM", { locale: fr }).replace(".", "");
          return (
            <View key={m.month} style={styles.barCol} testID={`home-chart-month-${m.month}`}>
              <Text style={styles.barValue} numberOfLines={1} adjustsFontSizeToFit>
                {m.total > 0 ? compact(m.total) : "–"}
              </Text>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.bar,
                    { height: `${Math.max(m.total > 0 ? 6 : 0, (m.total / max) * 100)}%`, backgroundColor: current ? colors.success : colors.borderStrong },
                  ]}
                />
              </View>
              <Text style={[styles.barLabel, current && styles.barLabelCurrent]}>{label}</Text>
            </View>
          );
        })}
      </View>
      <Text style={styles.chartFoot}>Total 6 mois : {formatDT(total)}</Text>
    </View>
  );
}

/** Short bar label: 1250 → "1,3k", 850 → "850". */
function compact(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(".", ",")}k`;
  return String(Math.round(n));
}

function QuickAction({ icon, label, onPress, testID }: { icon: "person-add" | "cart"; label: string; onPress: () => void; testID: string }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable testID={testID} onPress={onPress} style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
      <View style={styles.actionIcon}>
        <Ionicons name={icon} size={24} color={colors.onBrandTertiary} />
      </View>
      <Text style={styles.actionLabel}>{label}</Text>
      <Ionicons name="add-circle" size={22} color={colors.brandPrimary} style={styles.actionPlus} />
    </Pressable>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
    backgroundColor: c.surface,
  },
  date: { fontFamily: fonts.bodySemi, fontSize: 13, color: c.muted, textTransform: "capitalize" },
  title: { fontFamily: fonts.bodyXBold, fontSize: 32, color: c.onSurface },
  badge: { width: 48, height: 48, borderRadius: 16, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center" },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, gap: spacing.xl },
  hero: { backgroundColor: c.surfaceInverse, borderRadius: radius.lg, padding: spacing.xl, gap: spacing.sm },
  heroLabel: { fontFamily: fonts.bodySemi, fontSize: 14, color: c.onSurfaceInverse, opacity: 0.75 },
  heroLoader: { marginVertical: spacing.xl, alignSelf: "flex-start" },
  heroError: { gap: spacing.md, marginTop: spacing.sm },
  heroAmount: { fontFamily: fonts.display, fontSize: 40 },
  heroRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    backgroundColor: c.brandSecondary,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  pillText: { fontFamily: fonts.bodyBold, fontSize: 13, color: c.onSurfaceInverse },
  heroSub: { fontFamily: fonts.body, fontSize: 13, color: c.onSurfaceInverse, opacity: 0.7 },
  actions: { flexDirection: "row", gap: spacing.md },
  action: {
    flex: 1,
    backgroundColor: c.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    minHeight: 120,
    justifyContent: "space-between",
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  actionIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: c.brandTertiary, alignItems: "center", justifyContent: "center" },
  actionLabel: { fontFamily: fonts.bodyBold, fontSize: 16, color: c.onSurface, marginTop: spacing.md },
  actionPlus: { position: "absolute", top: spacing.lg, right: spacing.lg },
  section: { gap: spacing.md },
  sectionHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: spacing.xs },
  sectionTitle: { fontFamily: fonts.bodyXBold, fontSize: 20, color: c.onSurface },
  link: { fontFamily: fonts.bodyBold, fontSize: 14, color: c.onSurfaceTertiary },
  card: { backgroundColor: c.surfaceSecondary, borderRadius: radius.lg, paddingHorizontal: spacing.lg },
  divider: { borderTopWidth: 1, borderTopColor: c.divider },
  empty: { fontFamily: fonts.body, fontSize: 14, color: c.muted, paddingVertical: spacing.xl, textAlign: "center" },
  flex: { flex: 1 },
  remBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: c.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginTop: -spacing.sm,
  },
  remIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: "#1FA855", alignItems: "center", justifyContent: "center" },
  remTitle: { fontFamily: fonts.bodyBold, fontSize: 16, color: c.onSurface },
  remSub: { fontFamily: fonts.body, fontSize: 13, color: c.muted },
  statsRow: { flexDirection: "row", gap: spacing.md, marginTop: -spacing.sm },
  stat: { flex: 1, backgroundColor: c.surfaceSecondary, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.xs },
  statLabel: { fontFamily: fonts.bodySemi, fontSize: 13, color: c.muted },
  statValue: { fontFamily: fonts.display, fontSize: 24 },
  topRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 60 },
  rank: { width: 24, fontFamily: fonts.display, fontSize: 16, color: c.muted },
  topName: { fontFamily: fonts.bodyBold, fontSize: 15, color: c.onSurface },
  topPhone: { fontFamily: fonts.body, fontSize: 12, color: c.muted },
  topReste: { fontFamily: fonts.display, fontSize: 16, color: c.warningText },
  chartCard: { backgroundColor: c.surfaceSecondary, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  chart: { flexDirection: "row", gap: spacing.sm, height: 150 },
  barCol: { flex: 1, alignItems: "center", gap: spacing.xs },
  barValue: { fontFamily: fonts.displayMedium, fontSize: 11, color: c.onSurfaceTertiary, height: 16 },
  barTrack: { flex: 1, width: "70%", justifyContent: "flex-end", backgroundColor: c.surface, borderRadius: radius.sm, overflow: "hidden" },
  bar: { width: "100%", borderRadius: radius.sm },
  barLabel: { fontFamily: fonts.bodySemi, fontSize: 12, color: c.muted, textTransform: "capitalize" },
  barLabelCurrent: { color: c.onSurface, fontFamily: fonts.bodyBold },
  chartFoot: { fontFamily: fonts.bodySemi, fontSize: 13, color: c.onSurfaceTertiary },
}));
