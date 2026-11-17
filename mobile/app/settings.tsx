import { Ionicons } from "@react-native-vector-icons/ionicons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Platform, Pressable, Text, View } from "react-native";

import { api } from "@/src/api";
import { Button } from "@/src/components/Button";
import { Field } from "@/src/components/Field";
import { FormScreen } from "@/src/components/FormScreen";
import { exportExcel } from "@/src/export";
import { success } from "@/src/haptics";
import { queryClient } from "@/src/query-client";
import { useSettings } from "@/src/settings";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { useToast } from "@/src/toast";
import { ShopSettings } from "@/src/types";

export default function SettingsScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const toast = useToast();
  const q = useSettings();
  const [shop, setShop] = useState("");
  const [d17, setD17] = useState("");
  const [errors, setErrors] = useState<{ shop?: string; d17?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);

  const runExport = async () => {
    setExporting(true);
    try {
      await exportExcel();
      if (Platform.OS === "web") toast("Fichier Excel téléchargé");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Échec de l'export", "error");
    } finally {
      setExporting(false);
    }
  };

  useEffect(() => {
    if (q.data) {
      setShop(q.data.shop_name);
      setD17(q.data.d17_number);
    }
  }, [q.data]);

  const save = async () => {
    const e: typeof errors = {};
    const digits = d17.replace(/\s/g, "");
    if (!shop.trim()) e.shop = "Le nom de la boutique est obligatoire";
    if (digits && !/^\d{8}$/.test(digits)) e.d17 = "Le numéro D17 doit contenir 8 chiffres";
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const res = await api<ShopSettings>("/settings", "PUT", { shop_name: shop.trim(), d17_number: digits });
      queryClient.setQueryData(["settings"], res);
      success();
      toast("Paramètres enregistrés");
      router.back();
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : "Erreur" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormScreen testID="settings-screen" title="Paramètres" subtitle="Utilisés dans les rappels et les reçus">
      {q.isLoading ? (
        <ActivityIndicator color={colors.brandPrimary} />
      ) : (
        <>
          <Field
            testID="settings-shop-name-input"
            label="Nom de la boutique *"
            value={shop}
            onChangeText={(t) => {
              setShop(t);
              setErrors((x) => ({ ...x, shop: undefined }));
            }}
            placeholder="WMarket"
            error={errors.shop}
          />
          <Field
            testID="settings-d17-input"
            label="Numéro D17"
            value={d17}
            onChangeText={(t) => {
              setD17(t);
              setErrors((x) => ({ ...x, d17: undefined }));
            }}
            placeholder="29845999"
            keyboardType="number-pad"
            maxLength={10}
            hint="Affiché aux clients pour payer par D17 (laisser vide pour masquer)"
            error={errors.d17}
          />
          <View style={styles.preview}>
            <Text style={styles.previewLabel}>Aperçu de la ligne de paiement</Text>
            <Text testID="settings-payment-preview" style={styles.previewText}>
              {d17.replace(/\s/g, "")
                ? `Vous pouvez payer par D17 au numéro ${d17.replace(/\s/g, "")}`
                : "Aucune ligne de paiement D17"}
            </Text>
          </View>
          {!!errors.form && <Text style={styles.error}>{errors.form}</Text>}
          <Button testID="settings-save-button" label="Enregistrer" onPress={save} loading={busy} />

          <View style={styles.tools}>
            <Text style={styles.toolsTitle}>Outils</Text>
            <View style={styles.toolsCard}>
              <ToolRow testID="settings-reminders-button" icon="logo-whatsapp" label="Rappels groupés" hint="Relancer les crédits de plus de 30 jours" onPress={() => router.push("/reminders")} />
              <ToolRow testID="settings-change-pin-button" icon="key-outline" label="Changer le code PIN" hint="PIN actuel puis nouveau PIN" onPress={() => router.push("/change-pin")} />
              <ToolRow
                testID="settings-export-button"
                icon="grid-outline"
                label={exporting ? "Export en cours…" : "Exporter en Excel"}
                hint="Crédits, avances et clients (.xlsx)"
                onPress={runExport}
                disabled={exporting}
                last
              />
            </View>
          </View>
        </>
      )}
    </FormScreen>
  );
}

type ToolRowProps = {
  testID: string;
  icon: "logo-whatsapp" | "key-outline" | "grid-outline";
  label: string;
  hint: string;
  onPress: () => void;
  disabled?: boolean;
  last?: boolean;
};

function ToolRow({ testID, icon, label, hint, onPress, disabled, last }: ToolRowProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.toolRow, !last && styles.toolDivider, (pressed || disabled) && styles.pressed]}
    >
      <View style={styles.toolIcon}>
        <Ionicons name={icon} size={20} color={colors.onBrandTertiary} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.toolLabel}>{label}</Text>
        <Text style={styles.toolHint}>{hint}</Text>
      </View>
      {disabled ? <ActivityIndicator color={colors.muted} /> : <Ionicons name="chevron-forward" size={20} color={colors.muted} />}
    </Pressable>
  );
}

const useStyles = makeStyles((c) => ({
  flex: { flex: 1 },
  tools: { gap: spacing.sm, marginTop: spacing.sm },
  toolsTitle: { fontFamily: fonts.bodyBold, fontSize: 13, color: c.onSurfaceTertiary, textTransform: "uppercase", letterSpacing: 0.5 },
  toolsCard: { backgroundColor: c.surfaceSecondary, borderRadius: radius.lg, overflow: "hidden" },
  toolRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.lg, minHeight: 64 },
  toolDivider: { borderBottomWidth: 1, borderBottomColor: c.divider },
  toolIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: c.brandTertiary, alignItems: "center", justifyContent: "center" },
  toolLabel: { fontFamily: fonts.bodyBold, fontSize: 15, color: c.onSurface },
  toolHint: { fontFamily: fonts.body, fontSize: 12, color: c.muted },
  pressed: { opacity: 0.6 },
  preview: { backgroundColor: c.warningSoft, borderRadius: radius.md, padding: spacing.lg, gap: spacing.xs },
  previewLabel: { fontFamily: fonts.bodySemi, fontSize: 12, color: c.warningText, opacity: 0.8 },
  previewText: { fontFamily: fonts.bodyBold, fontSize: 15, color: c.warningText },
  error: { fontFamily: fonts.bodySemi, fontSize: 14, color: c.errorText },
}));
