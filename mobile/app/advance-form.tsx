import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { api } from "@/src/api";
import { Button } from "@/src/components/Button";
import { DateField } from "@/src/components/DateField";
import { Field } from "@/src/components/Field";
import { FormScreen } from "@/src/components/FormScreen";
import { formatDate, formatDT, parseAmount, todayISO, toMillimes } from "@/src/format";
import { success } from "@/src/haptics";
import { queryClient } from "@/src/query-client";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { useToast } from "@/src/toast";
import { ClientDetail } from "@/src/types";

export default function AdvanceForm() {
  const { clientId, creditId } = useLocalSearchParams<{ clientId: string; creditId?: string }>();
  const isGlobal = !creditId;
  const styles = useStyles();
  const { colors } = useTheme();
  const toast = useToast();
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const q = useQuery({ queryKey: ["client", clientId], queryFn: () => api<ClientDetail>(`/clients/${clientId}`) });
  const credit = q.data?.credits.find((c) => c.id === creditId);
  const reste = isGlobal ? (q.data?.reste ?? 0) : (credit?.reste ?? 0);
  const amountN = parseAmount(amount);

  // Preview: oldest unpaid credits first (API returns newest first).
  const allocation = useMemo(() => {
    if (!isGlobal || !q.data || isNaN(amountN) || amountN <= 0) return [];
    let left = toMillimes(amountN);
    const out: { id: string; article: string; date: string; part: number; resteAfter: number }[] = [];
    for (const cr of [...q.data.credits].reverse()) {
      if (left <= 0) break;
      const r = toMillimes(cr.reste);
      if (r <= 0) continue;
      const part = Math.min(r, left);
      left -= part;
      out.push({ id: cr.id, article: cr.article, date: cr.date, part: part / 1000, resteAfter: (r - part) / 1000 });
    }
    return out;
  }, [isGlobal, q.data, amountN]);

  const save = async () => {
    if (isNaN(amountN) || amountN <= 0) {
      setError("Saisissez un montant valide");
      return;
    }
    if (toMillimes(amountN) > toMillimes(reste)) {
      setError(`Le montant dépasse le reste à payer (${formatDT(reste)})`);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = { amount: amountN, date, note: note.trim() };
      if (isGlobal) await api(`/clients/${clientId}/global-payment`, "POST", body);
      else await api(`/credits/${creditId}/advances`, "POST", body);
      await queryClient.invalidateQueries();
      success();
      toast(isGlobal ? "Paiement global enregistré" : "Avance enregistrée");
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur");
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormScreen
      testID="advance-form-screen"
      title={isGlobal ? "Paiement global" : "Nouvelle avance"}
      subtitle={q.data ? (isGlobal ? q.data.name : `${q.data.name} · ${credit?.article ?? ""}`) : undefined}
    >
      {q.isLoading ? (
        <ActivityIndicator color={colors.brandPrimary} />
      ) : (
        <>
          <View style={styles.resteCard}>
            <Text style={styles.resteLabel}>{isGlobal ? "Reste total du client" : "Reste à payer sur ce crédit"}</Text>
            <Text testID="advance-form-reste" style={styles.resteValue}>
              {formatDT(reste)}
            </Text>
          </View>

          <View style={styles.amountWrap}>
            <Field
              testID="advance-form-amount-input"
              label="Montant reçu *"
              value={amount}
              onChangeText={(t) => {
                setAmount(t);
                setError("");
              }}
              placeholder="0"
              keyboardType="decimal-pad"
              autoFocus
              big
              suffix="DT"
              error={error}
            />
            <Pressable
              testID="advance-form-pay-all-button"
              onPress={() => {
                setAmount(String(reste).replace(".", ","));
                setError("");
              }}
              style={styles.payAll}
            >
              <Text style={styles.payAllText}>Tout payer ({formatDT(reste)})</Text>
            </Pressable>
          </View>

          <DateField testID="advance-form-date" value={date} onChange={setDate} />
          <Field
            testID="advance-form-note-input"
            label="Note (optionnel)"
            value={note}
            onChangeText={setNote}
            placeholder="Ex : payé en espèces"
          />

          {isGlobal && allocation.length > 0 && (
            <View style={styles.alloc} testID="advance-form-allocation">
              <Text style={styles.allocTitle}>Répartition (crédits les plus anciens d&apos;abord)</Text>
              {allocation.map((a) => (
                <View key={a.id} style={styles.allocRow}>
                  <View style={styles.flex}>
                    <Text style={styles.allocArticle} numberOfLines={1}>
                      {a.article}
                    </Text>
                    <Text style={styles.allocSub}>
                      {formatDate(a.date)} · reste après : {formatDT(a.resteAfter)}
                    </Text>
                  </View>
                  <Text style={styles.allocAmount}>−{formatDT(a.part)}</Text>
                </View>
              ))}
            </View>
          )}

          <Button
            testID="advance-form-save-button"
            label={isGlobal ? "Enregistrer le paiement" : "Enregistrer l'avance"}
            variant="success"
            onPress={save}
            loading={busy}
          />
        </>
      )}
    </FormScreen>
  );
}

const useStyles = makeStyles((c) => ({
  flex: { flex: 1 },
  resteCard: { backgroundColor: c.warningSoft, borderRadius: radius.md, padding: spacing.lg, gap: 2 },
  resteLabel: { fontFamily: fonts.bodySemi, fontSize: 14, color: c.warningText },
  resteValue: { fontFamily: fonts.display, fontSize: 28, color: c.warningText },
  amountWrap: { gap: spacing.sm },
  payAll: {
    alignSelf: "flex-start",
    backgroundColor: c.surfaceTertiary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    height: 40,
    justifyContent: "center",
  },
  payAllText: { fontFamily: fonts.bodyBold, fontSize: 14, color: c.onSurface },
  alloc: { backgroundColor: c.surfaceSecondary, borderRadius: radius.md, padding: spacing.lg, gap: spacing.md },
  allocTitle: { fontFamily: fonts.bodyBold, fontSize: 14, color: c.onSurfaceTertiary },
  allocRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  allocArticle: { fontFamily: fonts.bodySemi, fontSize: 15, color: c.onSurface },
  allocSub: { fontFamily: fonts.body, fontSize: 12, color: c.muted },
  allocAmount: { fontFamily: fonts.display, fontSize: 16, color: c.successText },
}));
