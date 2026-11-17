import { Ionicons } from "@react-native-vector-icons/ionicons";
import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ComponentRef, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

import { api } from "@/src/api";
import { Button } from "@/src/components/Button";
import { DateField } from "@/src/components/DateField";
import { Field } from "@/src/components/Field";
import { FormScreen } from "@/src/components/FormScreen";
import { formatDT, initials, parseAmount, todayISO, toMillimes } from "@/src/format";
import { success } from "@/src/haptics";
import { queryClient } from "@/src/query-client";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { useToast } from "@/src/toast";
import { ClientDetail, ClientSummary } from "@/src/types";

export default function CreditForm() {
  const params = useLocalSearchParams<{ clientId?: string; creditId?: string }>();
  const styles = useStyles();
  const toast = useToast();
  const { colors } = useTheme();
  const editing = !!params.creditId;
  const [clientId, setClientId] = useState<string | undefined>(params.clientId);
  const [article, setArticle] = useState("");
  const [price, setPrice] = useState("");
  const [date, setDate] = useState(todayISO());
  const [advance, setAdvance] = useState("");
  const [errors, setErrors] = useState<{ client?: string; article?: string; price?: string; advance?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const priceRef = useRef<ComponentRef<typeof TextInput>>(null);

  const client = useQuery({
    queryKey: ["client", clientId],
    queryFn: () => api<ClientDetail>(`/clients/${clientId}`),
    enabled: !!clientId,
  });
  const credit = client.data?.credits.find((c) => c.id === params.creditId);

  useEffect(() => {
    if (credit) {
      setArticle(credit.article);
      setPrice(String(credit.price).replace(".", ","));
      setDate(credit.date);
    }
  }, [credit]);

  const priceN = parseAmount(price);
  const advanceN = advance ? parseAmount(advance) : 0;
  const resteN = !isNaN(priceN) && !isNaN(advanceN) ? priceN - advanceN : NaN;

  const save = async () => {
    const e: typeof errors = {};
    if (!clientId) e.client = "Choisissez un client";
    if (!article.trim()) e.article = "L'article est obligatoire";
    if (isNaN(priceN) || priceN <= 0) e.price = "Saisissez un prix valide";
    if (!editing && (isNaN(advanceN) || advanceN < 0)) e.advance = "Montant invalide";
    else if (!editing && !isNaN(priceN) && toMillimes(advanceN) > toMillimes(priceN))
      e.advance = "L'avance ne peut pas dépasser le prix";
    if (editing && credit && !isNaN(priceN) && toMillimes(priceN) < toMillimes(credit.total_avance))
      e.price = `Le prix ne peut pas être inférieur au total avancé (${formatDT(credit.total_avance)})`;
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      if (editing) {
        await api(`/credits/${params.creditId}`, "PUT", { article: article.trim(), price: priceN, date });
      } else {
        await api(`/clients/${clientId}/credits`, "POST", { article: article.trim(), price: priceN, date, initial_advance: advanceN });
      }
      await queryClient.invalidateQueries();
      success();
      toast(editing ? "Crédit modifié" : "Crédit ajouté");
      if (params.clientId) router.back();
      else router.replace(`/client/${clientId}`);
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : "Erreur" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormScreen
      testID="credit-form-screen"
      title={editing ? "Modifier le crédit" : "Nouveau crédit"}
      subtitle={client.data && params.clientId ? client.data.name : undefined}
    >
      {!params.clientId && (
        <ClientPicker
          selected={client.data}
          onSelect={(id) => {
            setClientId(id);
            setErrors((x) => ({ ...x, client: undefined }));
          }}
          error={errors.client}
        />
      )}
      <Field
        testID="credit-form-article-input"
        label="Article *"
        value={article}
        onChangeText={(t) => {
          setArticle(t);
          setErrors((x) => ({ ...x, article: undefined }));
        }}
        placeholder="Ex : Chaussures Nike, parfum…"
        returnKeyType="next"
        onSubmitEditing={() => priceRef.current?.focus()}
        error={errors.article}
      />
      <Field
        ref={priceRef}
        testID="credit-form-price-input"
        label="Prix *"
        value={price}
        onChangeText={(t) => {
          setPrice(t);
          setErrors((x) => ({ ...x, price: undefined }));
        }}
        placeholder="0"
        keyboardType="decimal-pad"
        big
        suffix="DT"
        error={errors.price}
      />
      {!editing && (
        <Field
          testID="credit-form-advance-input"
          label="Avance initiale (optionnel)"
          value={advance}
          onChangeText={(t) => {
            setAdvance(t);
            setErrors((x) => ({ ...x, advance: undefined }));
          }}
          placeholder="0"
          keyboardType="decimal-pad"
          big
          suffix="DT"
          error={errors.advance}
        />
      )}
      <DateField testID="credit-form-date" value={date} onChange={setDate} />

      {!editing && !isNaN(resteN) && priceN > 0 && (
        <View style={styles.preview} testID="credit-form-reste-preview">
          <Text style={styles.previewLabel}>Reste à payer</Text>
          <Text style={[styles.previewValue, { color: resteN > 0 ? colors.warningText : colors.successText }]}>
            {formatDT(Math.max(0, resteN))}
          </Text>
        </View>
      )}
      {!!errors.form && (
        <Text testID="credit-form-error" style={styles.error}>
          {errors.form}
        </Text>
      )}
      <Button testID="credit-form-save-button" label={editing ? "Enregistrer" : "Ajouter le crédit"} onPress={save} loading={busy} />
    </FormScreen>
  );
}

function ClientPicker({ selected, onSelect, error }: { selected?: ClientDetail; onSelect: (id: string) => void; error?: string }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(!selected);
  const list = useQuery({ queryKey: ["clients", ""], queryFn: () => api<ClientSummary[]>("/clients?q=") });
  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    const all = list.data ?? [];
    return (s ? all.filter((c) => c.name.toLowerCase().includes(s) || c.phone.includes(s)) : all).slice(0, 8);
  }, [list.data, search]);

  if (selected && !open) {
    return (
      <View style={styles.pickerWrap}>
        <Text style={styles.label}>Client *</Text>
        <View style={styles.selected} testID="credit-form-selected-client">
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials(selected.name)}</Text>
          </View>
          <View style={styles.flex}>
            <Text style={styles.clientName}>{selected.name}</Text>
            <Text style={styles.clientSub}>Reste : {formatDT(selected.reste)}</Text>
          </View>
          <Pressable testID="credit-form-change-client" onPress={() => setOpen(true)} hitSlop={8}>
            <Text style={styles.change}>Changer</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.pickerWrap}>
      <Text style={styles.label}>Client *</Text>
      <View style={[styles.searchBox, error ? { borderColor: colors.error } : null]}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <TextInput
          testID="credit-form-client-search"
          value={search}
          onChangeText={setSearch}
          placeholder="Rechercher un client"
          placeholderTextColor={colors.muted}
          style={styles.searchInput}
        />
      </View>
      <View style={styles.pickList}>
        {filtered.map((c) => (
          <Pressable
            key={c.id}
            testID={`credit-form-client-option-${c.id}`}
            onPress={() => {
              onSelect(c.id);
              setOpen(false);
            }}
            style={({ pressed }) => [styles.option, pressed && { backgroundColor: colors.surfaceTertiary }]}
          >
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials(c.name)}</Text>
            </View>
            <Text style={[styles.clientName, styles.flex]} numberOfLines={1}>
              {c.name}
            </Text>
            {c.reste > 0 && <Text style={styles.optReste}>{formatDT(c.reste)}</Text>}
          </Pressable>
        ))}
        {list.data && filtered.length === 0 && <Text style={styles.none}>Aucun client trouvé</Text>}
        <Pressable
          testID="credit-form-new-client-button"
          onPress={() => router.push({ pathname: "/client-form", params: { from: "picker" } })}
          style={styles.option}
        >
          <View style={[styles.avatar, { backgroundColor: colors.brandPrimary }]}>
            <Ionicons name="add" size={20} color={colors.onBrandPrimary} />
          </View>
          <Text style={styles.clientName}>Nouveau client</Text>
        </Pressable>
      </View>
      {!!error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  flex: { flex: 1 },
  error: { fontFamily: fonts.bodySemi, fontSize: 14, color: c.errorText },
  preview: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: c.surfaceSecondary,
    borderRadius: radius.md,
    padding: spacing.lg,
  },
  previewLabel: { fontFamily: fonts.bodySemi, fontSize: 15, color: c.onSurfaceTertiary },
  previewValue: { fontFamily: fonts.display, fontSize: 22 },
  pickerWrap: { gap: spacing.sm },
  label: { fontFamily: fonts.bodySemi, fontSize: 14, color: c.onSurfaceTertiary },
  selected: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: c.surfaceSecondary,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1.5,
    borderColor: c.brandPrimary,
  },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: c.surfaceTertiary, alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: fonts.bodyBold, fontSize: 14, color: c.onSurfaceTertiary },
  clientName: { fontFamily: fonts.bodyBold, fontSize: 15, color: c.onSurface },
  clientSub: { fontFamily: fonts.body, fontSize: 13, color: c.muted },
  change: { fontFamily: fonts.bodyBold, fontSize: 14, color: c.onSurfaceTertiary, textDecorationLine: "underline" },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    height: 52,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: c.border,
    backgroundColor: c.surfaceSecondary,
    paddingHorizontal: spacing.lg,
  },
  searchInput: { flex: 1, fontFamily: fonts.body, fontSize: 16, color: c.onSurface, height: 50 },
  pickList: { backgroundColor: c.surfaceSecondary, borderRadius: radius.md, overflow: "hidden" },
  option: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.md, minHeight: 56 },
  optReste: { fontFamily: fonts.display, fontSize: 14, color: c.warningText },
  none: { fontFamily: fonts.body, fontSize: 14, color: c.muted, padding: spacing.lg },
}));
