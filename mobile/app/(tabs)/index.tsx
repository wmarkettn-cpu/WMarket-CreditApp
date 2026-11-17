import { Ionicons } from "@react-native-vector-icons/ionicons";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api";
import { Button } from "@/src/components/Button";
import { EventRow } from "@/src/components/EventRow";
import { formatDayLabel, formatDT, todayISO } from "@/src/format";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { Dashboard } from "@/src/types";

export default function HomeScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const q = useQuery({ queryKey: ["dashboard"], queryFn: () => api<Dashboard>("/dashboard") });
  const d = q.data;

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.md }]}>
        <View>
          <Text style={styles.date}>{formatDayLabel(todayISO())}</Text>
          <Text style={styles.title}>WMarket</Text>
        </View>
        <View style={styles.badge}>
          <Ionicons name="storefront" size={22} color={colors.onBrandPrimary} />
        </View>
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

        <Animated.View entering={FadeInDown.delay(80).duration(350)} style={styles.actions}>
          <QuickAction testID="home-new-client-button" icon="person-add" label="Nouveau client" onPress={() => router.push("/client-form")} />
          <QuickAction testID="home-new-credit-button" icon="cart" label="Nouveau crédit" onPress={() => router.push("/credit-form")} />
        </Animated.View>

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
}));
