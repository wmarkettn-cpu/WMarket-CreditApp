import { Ionicons } from "@react-native-vector-icons/ionicons";
import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Linking, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api";
import { Button } from "@/src/components/Button";
import { ConfirmModal } from "@/src/components/ConfirmModal";
import { CreditCard } from "@/src/components/CreditCard";
import { EmptyState } from "@/src/components/EmptyState";
import { EventRow } from "@/src/components/EventRow";
import { ReceiptSheet } from "@/src/components/ReceiptSheet";
import { formatDateTime, formatDT } from "@/src/format";
import { queryClient } from "@/src/query-client";
import { reminderMessage, waUrl } from "@/src/receipt";
import { useSettings } from "@/src/settings";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { useToast } from "@/src/toast";
import { ClientDetail, EventItem } from "@/src/types";

type Pending = { kind: "client" | "credit" | "advance"; id: string; title: string; message: string } | null;

export default function ClientScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [tab, setTab] = useState<"credits" | "history">("credits");
  const [pending, setPending] = useState<Pending>(null);
  const [deleting, setDeleting] = useState(false);

  const q = useQuery({ queryKey: ["client", id], queryFn: () => api<ClientDetail>(`/clients/${id}`) });
  const ev = useQuery({ queryKey: ["client-events", id], queryFn: () => api<EventItem[]>(`/clients/${id}/events`) });
  const c = q.data;
  const settings = useSettings();
  const [receiptOpen, setReceiptOpen] = useState(false);
  const reminderUrl = c && settings.data && c.reste > 0 && c.phone ? waUrl(c.phone, reminderMessage(c, settings.data)) : null;

  const openReminder = async () => {
    if (!reminderUrl) return;
    try {
      await Linking.openURL(reminderUrl);
      await api(`/clients/${id}/reminded`, "POST");
      queryClient.invalidateQueries({ queryKey: ["client", id] });
      queryClient.invalidateQueries({ queryKey: ["client-events", id] });
    } catch {
      toast("Impossible d'ouvrir WhatsApp", "error");
    }
  };

  const confirmDelete = async () => {
    if (!pending) return;
    setDeleting(true);
    try {
      const path = { client: `/clients/${pending.id}`, credit: `/credits/${pending.id}`, advance: `/advances/${pending.id}` }[pending.kind];
      await api(path, "DELETE");
      if (pending.kind === "client") {
        router.back();
        queryClient.removeQueries({ queryKey: ["client", id] });
        queryClient.removeQueries({ queryKey: ["client-events", id] });
        queryClient.invalidateQueries();
        toast("Client supprimé");
        return;
      }
      await queryClient.invalidateQueries();
      toast(pending.kind === "credit" ? "Crédit supprimé" : "Avance supprimée");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erreur", "error");
    } finally {
      setDeleting(false);
      setPending(null);
    }
  };

  const refresh = () => {
    q.refetch();
    ev.refetch();
  };

  return (
    <View style={styles.root} testID="client-detail-screen">
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable testID="client-back-button" onPress={() => router.back()} style={styles.iconBtn} hitSlop={6}>
          <Ionicons name="chevron-back" size={24} color={colors.onSurface} />
        </Pressable>
        <View style={styles.headerTitle}>
          <Text testID="client-name" style={styles.name} numberOfLines={1}>
            {c?.name ?? " "}
          </Text>
          {!!c?.phone && (
            <Text testID="client-phone" style={styles.phone} numberOfLines={1}>
              {c.phone}
            </Text>
          )}
        </View>
        <Pressable
          testID="client-edit-button"
          onPress={() => router.push({ pathname: "/client-form", params: { id } })}
          style={styles.iconBtn}
          disabled={!c}
        >
          <Ionicons name="create-outline" size={22} color={colors.onSurface} />
        </Pressable>
        <Pressable
          testID="client-delete-button"
          disabled={!c}
          onPress={() =>
            c &&
            setPending({
              kind: "client",
              id: c.id,
              title: "Supprimer ce client ?",
              message: `${c.name} et tous ses crédits et avances seront supprimés définitivement.`,
            })
          }
          style={styles.iconBtn}
        >
          <Ionicons name="trash-outline" size={22} color={colors.errorText} />
        </Pressable>
      </View>

      {q.isLoading ? (
        <ActivityIndicator style={styles.loader} color={colors.brandPrimary} />
      ) : q.isError || !c ? (
        <EmptyState
          testID="client-error"
          icon="alert-circle-outline"
          title="Client introuvable"
          message={q.error?.message}
          action={<Button testID="client-retry-button" label="Réessayer" onPress={() => q.refetch()} />}
        />
      ) : (
        <>
          <ScrollView
            contentContainerStyle={styles.content}
            refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={refresh} tintColor={colors.muted} />}
          >
            <View style={styles.summary} testID="client-summary">
              <Text style={styles.sumLabel}>Reste total</Text>
              <Text
                testID="client-reste-total"
                style={[styles.sumAmount, { color: c.reste > 0 ? colors.warning : colors.success }]}
                adjustsFontSizeToFit
                numberOfLines={1}
              >
                {formatDT(c.reste)}
              </Text>
              <View style={styles.sumRow}>
                <View style={styles.sumCell}>
                  <Text style={styles.sumCellLabel}>Total achats</Text>
                  <Text testID="client-total-achats" style={styles.sumCellValue}>
                    {formatDT(c.total_achats)}
                  </Text>
                </View>
                <View style={styles.sumSep} />
                <View style={styles.sumCell}>
                  <Text style={styles.sumCellLabel}>Total avancé</Text>
                  <Text testID="client-total-avance" style={[styles.sumCellValue, { color: colors.success }]}>
                    {formatDT(c.total_avance)}
                  </Text>
                </View>
              </View>
              {!!c.note && <Text style={styles.note}>{c.note}</Text>}
            </View>

            <View style={styles.shareRow}>
              <Button
                testID="client-whatsapp-reminder-button"
                label="Rappel WhatsApp"
                icon="logo-whatsapp"
                variant="whatsapp"
                disabled={!reminderUrl}
                onPress={openReminder}
                style={styles.flex}
              />
              <Button
                testID="client-receipt-button"
                label="Reçu"
                icon="document-text-outline"
                variant="secondary"
                disabled={c.credits.length === 0 || !settings.data}
                onPress={() => setReceiptOpen(true)}
                style={styles.receiptBtn}
              />
            </View>
            {!reminderUrl && (
              <Text testID="client-reminder-hint" style={styles.hint}>
                {c.reste <= 0
                  ? "Rien à rappeler : ce client a tout payé."
                  : !c.phone
                    ? "Ajoutez un numéro de téléphone pour envoyer un rappel WhatsApp."
                    : "Numéro de téléphone invalide pour WhatsApp."}
              </Text>
            )}
            {!!c.last_reminder_at && (
              <Text testID="client-last-reminder" style={styles.hint}>
                Dernier rappel le {formatDateTime(c.last_reminder_at)}
              </Text>
            )}

            <View style={styles.segment}>
              {(["credits", "history"] as const).map((t) => (
                <Pressable
                  key={t}
                  testID={`client-tab-${t}`}
                  onPress={() => setTab(t)}
                  style={[styles.segBtn, tab === t && styles.segActive]}
                >
                  <Text style={[styles.segText, tab === t && styles.segTextActive]}>
                    {t === "credits" ? `Crédits (${c.credits.length})` : "Historique"}
                  </Text>
                </Pressable>
              ))}
            </View>

            {tab === "credits" ? (
              c.credits.length === 0 ? (
                <EmptyState testID="client-credits-empty" icon="cart-outline" title="Aucun crédit" message="Ajoutez un article acheté à crédit." />
              ) : (
                c.credits.map((cr) => (
                  <CreditCard
                    key={cr.id}
                    credit={cr}
                    onAdvance={() => router.push({ pathname: "/advance-form", params: { clientId: c.id, creditId: cr.id } })}
                    onEdit={() => router.push({ pathname: "/credit-form", params: { clientId: c.id, creditId: cr.id } })}
                    onDelete={() =>
                      setPending({
                        kind: "credit",
                        id: cr.id,
                        title: "Supprimer ce crédit ?",
                        message: `« ${cr.article} » (${formatDT(cr.price)}) et ses avances seront supprimés.`,
                      })
                    }
                    onDeleteAdvance={(aid) => {
                      const a = cr.advances.find((x) => x.id === aid);
                      setPending({
                        kind: "advance",
                        id: aid,
                        title: "Supprimer cette avance ?",
                        message: `L'avance de ${formatDT(a?.amount ?? 0)} sur « ${cr.article} » sera annulée.`,
                      });
                    }}
                  />
                ))
              )
            ) : (
              <View style={styles.historyCard} testID="client-history-list">
                {ev.isLoading ? (
                  <ActivityIndicator style={styles.loader} color={colors.brandPrimary} />
                ) : (ev.data ?? []).length === 0 ? (
                  <Text style={styles.emptyText}>Aucun événement.</Text>
                ) : (
                  ev.data!.map((e, i) => (
                    <View key={e.id} style={i > 0 && styles.divider}>
                      <EventRow event={e} showClient={false} />
                    </View>
                  ))
                )}
              </View>
            )}
          </ScrollView>

          <View style={[styles.bottomBar, { paddingBottom: insets.bottom + spacing.md }]}>
            <Button
              testID="client-global-payment-button"
              label="Paiement global"
              variant="success"
              disabled={c.reste <= 0}
              onPress={() => router.push({ pathname: "/advance-form", params: { clientId: c.id } })}
              style={styles.flex}
            />
            <Button
              testID="client-new-credit-button"
              label="Nouveau crédit"
              onPress={() => router.push({ pathname: "/credit-form", params: { clientId: c.id } })}
              style={styles.flex}
            />
          </View>
        </>
      )}

      {c && settings.data && (
        <ReceiptSheet visible={receiptOpen} onClose={() => setReceiptOpen(false)} client={c} settings={settings.data} />
      )}
      <ConfirmModal
        visible={!!pending}
        title={pending?.title ?? ""}
        message={pending?.message ?? ""}
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setPending(null)}
      />
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    backgroundColor: c.surface,
  },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: c.surfaceSecondary },
  headerTitle: { flex: 1, paddingHorizontal: spacing.xs },
  name: { fontFamily: fonts.bodyXBold, fontSize: 20, color: c.onSurface },
  phone: { fontFamily: fonts.body, fontSize: 13, color: c.muted },
  loader: { marginVertical: spacing["2xl"] },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xl, gap: spacing.md },
  summary: { backgroundColor: c.surfaceInverse, borderRadius: radius.lg, padding: spacing.xl, gap: spacing.xs },
  sumLabel: { fontFamily: fonts.bodySemi, fontSize: 14, color: c.onSurfaceInverse, opacity: 0.75 },
  sumAmount: { fontFamily: fonts.display, fontSize: 40 },
  sumRow: { flexDirection: "row", marginTop: spacing.md, alignItems: "center" },
  sumCell: { flex: 1, gap: 2 },
  sumSep: { width: 1, height: 32, backgroundColor: c.brandSecondary, marginHorizontal: spacing.md },
  sumCellLabel: { fontFamily: fonts.body, fontSize: 12, color: c.onSurfaceInverse, opacity: 0.7 },
  sumCellValue: { fontFamily: fonts.display, fontSize: 18, color: c.onSurfaceInverse },
  note: { fontFamily: fonts.body, fontSize: 13, color: c.onSurfaceInverse, opacity: 0.7, marginTop: spacing.md },
  shareRow: { flexDirection: "row", gap: spacing.md },
  receiptBtn: { paddingHorizontal: spacing.xl },
  hint: { fontFamily: fonts.body, fontSize: 13, color: c.muted, paddingHorizontal: spacing.xs },
  segment: { flexDirection: "row", backgroundColor: c.surfaceTertiary, borderRadius: radius.md, padding: 4, marginTop: spacing.sm },
  segBtn: { flex: 1, height: 44, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  segActive: { backgroundColor: c.surfaceSecondary },
  segText: { fontFamily: fonts.bodySemi, fontSize: 14, color: c.onSurfaceTertiary },
  segTextActive: { color: c.onSurface },
  historyCard: { backgroundColor: c.surfaceSecondary, borderRadius: radius.lg, paddingHorizontal: spacing.lg },
  divider: { borderTopWidth: 1, borderTopColor: c.divider },
  emptyText: { fontFamily: fonts.body, fontSize: 14, color: c.muted, textAlign: "center", paddingVertical: spacing.xl },
  bottomBar: {
    flexDirection: "row",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    backgroundColor: c.surfaceSecondary,
    borderTopWidth: 1,
    borderTopColor: c.border,
  },
  flex: { flex: 1 },
}));
