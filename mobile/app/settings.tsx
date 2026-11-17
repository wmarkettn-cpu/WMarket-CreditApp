import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";

import { api } from "@/src/api";
import { Button } from "@/src/components/Button";
import { Field } from "@/src/components/Field";
import { FormScreen } from "@/src/components/FormScreen";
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
        </>
      )}
    </FormScreen>
  );
}

const useStyles = makeStyles((c) => ({
  preview: { backgroundColor: c.warningSoft, borderRadius: radius.md, padding: spacing.lg, gap: spacing.xs },
  previewLabel: { fontFamily: fonts.bodySemi, fontSize: 12, color: c.warningText, opacity: 0.8 },
  previewText: { fontFamily: fonts.bodyBold, fontSize: 15, color: c.warningText },
  error: { fontFamily: fonts.bodySemi, fontSize: 14, color: c.errorText },
}));
