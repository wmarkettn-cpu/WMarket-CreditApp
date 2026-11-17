import { Ionicons } from "@react-native-vector-icons/ionicons";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, AppState, Linking, Pressable, Text, View } from "react-native";

import { api } from "@/src/api";
import { Button } from "@/src/components/Button";
import { EmptyState } from "@/src/components/EmptyState";
import { FormScreen } from "@/src/components/FormScreen";
import { formatDate, formatDT, todayISO } from "@/src/format";
import { queryClient } from "@/src/query-client";
import { reminderMessage, waUrl } from "@/src/receipt";
import { useSettings } from "@/src/settings";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { useToast } from "@/src/toast";
import { ClientDetail, ReminderItem, Reminders } from "@/src/types";

export default function RemindersScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const toast = useToast();
  const settings = useSettings();
  const q = useQuery({ queryKey: ["reminders"], queryFn: () => api<Reminders>(`/reminders?today=${todayISO()}`) });
  const due = useMemo(() => q.data?.due ?? [], [q.data]);
  // Prefetch details so WhatsApp opens synchronously on tap (no popup blocking).
  const details = useQuery({
    queryKey: ["reminder-details", due.map((d) => d.id).join(",")],
    queryFn: async () => {
      const list = await Promise.all(due.map((d) => api<ClientDetail>(`/clients/${d.id}`)));
      return Object.fromEntries(list.map((c) => [c.id, c]));
    },
    enabled: due.length > 0,
  });
  const [step, setStep] = useState<number | null>(null);
  const [sent, setSent] = useState<Record<string, string>>({});
  const [waiting, setWaiting] = useState(false);
  const [lastName, setLastName] = useState("");

  useEffect(() => {
    const sub = AppState.addEventListener("change", (st) => {
      if (st === "active") setWaiting(false);
    });
    return () => sub.remove();
  }, []);

  const ready = !!settings.data && !!details.data;

  const send = (item: ReminderItem) => {
    const detail = details.data?.[item.id];
    const url = detail && settings.data ? waUrl(item.phone, reminderMessage(detail, settings.data)) : null;
    if (!url) {
      toast("Impossible de préparer le message", "error");
      return false;
    }
    Linking.openURL(url).catch(() => toast("Impossible d'ouvrir WhatsApp", "error"));
    setSent((s) => ({ ...s, [item.id]: new Date().toISOString() }));
    setLastName(item.name);
    setWaiting(true);
    api(`/clients/${item.id}/reminded`, "POST")
      .then(() => {
        queryClient.invalidateQueries({ queryKey: ["client", item.id] });
        queryClient.invalidateQueries({ queryKey: ["client-events", item.id] });
        queryClient.invalidateQueries({ queryKey: ["events"] });
        queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      })
      .catch(() => toast("Rappel non enregistré", "error"));
    return true;
  };

  const sendStep = (i: number) => {
    if (send(due[i])) setStep(i + 1);
  };

  const sentCount = Object.keys(sent).length;
  const nextItem = step !== null && step < due.length ? due[step] : null;

  return (
    <FormScreen testID="reminders-screen" title="Rappels groupés" subtitle={`Crédits impayés depuis plus de ${q.data?.min_days ?? 30} jours`}>
      {q.isLoading ? (
        <ActivityIndicator color={colors.brandPrimary} />
      ) : q.isError ? (
        <EmptyState
          testID="reminders-error"
          icon="cloud-offline-outline"
          title="Erreur de chargement"
          message={q.error.message}
          action={<Button testID="reminders-retry-button" label="Réessayer" onPress={() => q.refetch()} />}
        />
      ) : due.length === 0 && (q.data?.no_phone.length ?? 0) === 0 ? (
        <EmptyState
          testID="reminders-empty"
          icon="checkmark-done-circle-outline"
          title="Aucun client à relancer"
          message="Aucun crédit impayé de plus de 30 jours."
        />
      ) : (
        <>
          {due.length > 0 && (
            <View style={styles.flow} testID="reminders-flow-card">
              {step === null ? (
                <>
                  <Text style={styles.flowTitle}>
                    {due.length} client{due.length > 1 ? "s" : ""} à relancer sur WhatsApp
                  </Text>
                  <Text style={styles.flowSub}>WhatsApp s&apos;ouvre pour chaque client : envoyez le message puis revenez ici pour passer au suivant.</Text>
                  <Button
                    testID="reminders-start-button"
                    label="Commencer les rappels"
                    icon="logo-whatsapp"
                    variant="whatsapp"
                    onPress={() => sendStep(0)}
                    disabled={!ready}
                    loading={!ready && details.isLoading}
                  />
                </>
              ) : nextItem ? (
                <>
                  <Text style={styles.flowStep} testID="reminders-progress">
                    {sentCount} / {due.length} envoyé{sentCount > 1 ? "s" : ""}
                  </Text>
                  {!!lastName && (
                    <Text testID="reminders-last-sent" style={styles.flowSub}>
                      {waiting ? "WhatsApp ouvert pour" : "Envoyé à"} {lastName}
                      {waiting ? " — revenez ici après l'envoi" : " ✓"}
                    </Text>
                  )}
                  <Text testID="reminders-next-name" style={styles.flowTitle} numberOfLines={1}>
                    Prochain client : {nextItem.name}
                  </Text>
                  <Text style={styles.flowSub}>Reste {formatDT(nextItem.reste)} · depuis {nextItem.age_days} jours</Text>
                  <View style={styles.flowRow}>
                    <Button
                      testID="reminders-skip-button"
                      label="Passer"
                      variant="secondary"
                      onPress={() => setStep(step! + 1)}
                      style={styles.skip}
                    />
                    <Button
                      testID="reminders-next-button"
                      label="Suivant"
                      icon="logo-whatsapp"
                      variant="whatsapp"
                      onPress={() => sendStep(step!)}
                      style={styles.flex}
                    />
                  </View>
                </>
              ) : (
                <View style={styles.done} testID="reminders-done">
                  <Ionicons name="checkmark-circle" size={36} color={colors.success} />
                  <Text style={styles.flowTitle}>Terminé · {sentCount} rappel{sentCount > 1 ? "s" : ""} envoyé{sentCount > 1 ? "s" : ""}</Text>
                  <Button testID="reminders-restart-button" label="Recommencer" variant="secondary" onPress={() => setStep(0)} />
                </View>
              )}
            </View>
          )}

          {due.length > 0 && (
            <Section title={`À relancer (${due.length})`}>
              {due.map((d, i) => (
                <Row key={d.id} item={d} sentAt={sent[d.id]} current={step === i} onSend={() => send(d)} canSend={ready} />
              ))}
            </Section>
          )}
          {(q.data?.no_phone.length ?? 0) > 0 && (
            <Section title={`Sans téléphone (${q.data!.no_phone.length})`} testID="reminders-no-phone-section">
              {q.data!.no_phone.map((d) => (
                <Row key={d.id} item={d} noPhone />
              ))}
            </Section>
          )}
        </>
      )}
    </FormScreen>
  );
}

function Section({ title, children, testID }: { title: string; children: React.ReactNode; testID?: string }) {
  const styles = useStyles();
  return (
    <View style={styles.section} testID={testID}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

type RowProps = { item: ReminderItem; sentAt?: string; current?: boolean; onSend?: () => void; canSend?: boolean; noPhone?: boolean };

function Row({ item, sentAt, current, onSend, canSend, noPhone }: RowProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const last = sentAt ?? item.last_reminder_at;
  return (
    <View testID={`reminder-row-${item.id}`} style={[styles.row, current && styles.rowCurrent]}>
      <View style={styles.flex}>
        <Text style={styles.name} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={styles.meta}>
          {noPhone ? "Pas de numéro valide" : item.phone} · depuis {item.age_days} j
        </Text>
        {!!last && <Text style={styles.last}>Dernier rappel le {formatDate(last.slice(0, 10))}</Text>}
      </View>
      <View style={styles.right}>
        <Text testID={`reminder-reste-${item.id}`} style={styles.reste}>
          {formatDT(item.reste)}
        </Text>
        {sentAt ? (
          <View style={styles.badge} testID={`reminder-sent-${item.id}`}>
            <Ionicons name="checkmark" size={12} color={colors.successText} />
            <Text style={styles.badgeText}>Envoyé</Text>
          </View>
        ) : (
          !noPhone && (
            <Pressable testID={`reminder-send-${item.id}`} onPress={onSend} disabled={!canSend} hitSlop={6} style={styles.sendBtn}>
              <Ionicons name="logo-whatsapp" size={18} color="#1FA855" />
            </Pressable>
          )
        )}
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  flex: { flex: 1 },
  flow: { backgroundColor: c.surfaceSecondary, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  flowStep: { fontFamily: fonts.bodyBold, fontSize: 12, color: c.successText, textTransform: "uppercase", letterSpacing: 0.5 },
  flowTitle: { fontFamily: fonts.bodyXBold, fontSize: 17, color: c.onSurface },
  flowSub: { fontFamily: fonts.body, fontSize: 14, color: c.muted, lineHeight: 20 },
  flowRow: { flexDirection: "row", gap: spacing.md },
  skip: { paddingHorizontal: spacing.lg },
  done: { alignItems: "center", gap: spacing.md },
  section: { gap: spacing.sm },
  sectionTitle: { fontFamily: fonts.bodyBold, fontSize: 13, color: c.onSurfaceTertiary, textTransform: "uppercase", letterSpacing: 0.5 },
  card: { backgroundColor: c.surfaceSecondary, borderRadius: radius.lg, overflow: "hidden" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    paddingHorizontal: spacing.lg,
    minHeight: 68,
    borderBottomWidth: 1,
    borderBottomColor: c.divider,
  },
  rowCurrent: { backgroundColor: c.successSoft },
  name: { fontFamily: fonts.bodyBold, fontSize: 15, color: c.onSurface },
  meta: { fontFamily: fonts.body, fontSize: 12, color: c.muted },
  last: { fontFamily: fonts.bodySemi, fontSize: 12, color: c.onSurfaceTertiary },
  right: { alignItems: "flex-end", gap: spacing.xs },
  reste: { fontFamily: fonts.display, fontSize: 16, color: c.warningText },
  badge: { flexDirection: "row", alignItems: "center", gap: 2, backgroundColor: c.successSoft, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  badgeText: { fontFamily: fonts.bodyBold, fontSize: 11, color: c.successText },
  sendBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: c.surface, alignItems: "center", justifyContent: "center" },
}));
