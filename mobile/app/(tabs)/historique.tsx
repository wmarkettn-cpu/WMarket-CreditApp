import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { ActivityIndicator, RefreshControl, SectionList, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api";
import { Button } from "@/src/components/Button";
import { EmptyState } from "@/src/components/EmptyState";
import { EventRow } from "@/src/components/EventRow";
import { formatDayLabel, localDayOf } from "@/src/format";
import { fonts, makeStyles, spacing, useTheme } from "@/src/theme";
import { EventItem } from "@/src/types";

function groupByDay(events: EventItem[]) {
  const map = new Map<string, EventItem[]>();
  for (const e of events) {
    const day = localDayOf(e.created_at);
    if (!map.has(day)) map.set(day, []);
    map.get(day)!.push(e);
  }
  return Array.from(map, ([day, data]) => ({ title: formatDayLabel(day), data }));
}

export default function HistoryScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const q = useQuery({ queryKey: ["events"], queryFn: () => api<EventItem[]>("/events?limit=500") });
  const sections = useMemo(() => groupByDay(q.data ?? []), [q.data]);

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.md }]}>
        <Text style={styles.title}>Historique</Text>
        <Text style={styles.subtitle}>Toutes les opérations, tous clients</Text>
      </View>
      {q.isLoading ? (
        <ActivityIndicator style={styles.loader} color={colors.brandPrimary} />
      ) : q.isError ? (
        <EmptyState
          testID="history-error"
          icon="cloud-offline-outline"
          title="Erreur de chargement"
          message={q.error.message}
          action={<Button testID="history-retry-button" label="Réessayer" onPress={() => q.refetch()} />}
        />
      ) : (
        <SectionList
          testID="history-list"
          sections={sections}
          keyExtractor={(e) => e.id}
          stickySectionHeadersEnabled
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor={colors.muted} />}
          renderSectionHeader={({ section }) => <Text style={styles.section}>{section.title}</Text>}
          renderItem={({ item, index }) => (
            <View style={[styles.item, index > 0 && styles.divider]}>
              <EventRow event={item} />
            </View>
          )}
          ListEmptyComponent={
            <EmptyState testID="history-empty" icon="time-outline" title="Aucun historique" message="Les crédits et avances apparaîtront ici." />
          }
        />
      )}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  header: { paddingHorizontal: spacing.xl, paddingBottom: spacing.md, backgroundColor: c.surface },
  title: { fontFamily: fonts.bodyXBold, fontSize: 32, color: c.onSurface },
  subtitle: { fontFamily: fonts.body, fontSize: 14, color: c.muted },
  loader: { marginTop: spacing["2xl"] },
  list: { paddingBottom: spacing.xl },
  section: {
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    color: c.onSurfaceTertiary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    backgroundColor: c.surface,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  item: { backgroundColor: c.surfaceSecondary, paddingHorizontal: spacing.xl },
  divider: { borderTopWidth: 1, borderTopColor: c.divider },
}));
