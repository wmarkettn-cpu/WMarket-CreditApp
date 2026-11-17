import { Ionicons } from "@react-native-vector-icons/ionicons";
import * as Clipboard from "expo-clipboard";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { useState } from "react";
import { Linking, Modal, Platform, Pressable, Share, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { receiptHtml, receiptText, waUrl } from "@/src/receipt";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { useToast } from "@/src/toast";
import { ClientDetail, ShopSettings } from "@/src/types";

type Props = { visible: boolean; onClose: () => void; client: ClientDetail; settings: ShopSettings };

export function ReceiptSheet({ visible, onClose, client, settings }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const textUrl = client.phone ? waUrl(client.phone, receiptText(client, settings)) : null;

  const sharePdf = async () => {
    setBusy(true);
    try {
      const html = receiptHtml(client, settings);
      if (Platform.OS === "web") {
        await Print.printAsync({ html });
      } else {
        const { uri } = await Print.printToFileAsync({ html, width: 595, height: 842 });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf", dialogTitle: `Reçu ${client.name}` });
        } else {
          toast("Partage indisponible sur cet appareil", "error");
        }
      }
      onClose();
    } catch {
      toast("Impossible de générer le reçu", "error");
    } finally {
      setBusy(false);
    }
  };

  const shareText = async () => {
    if (!textUrl) return;
    onClose();
    try {
      await Linking.openURL(textUrl);
    } catch {
      toast("Impossible d'ouvrir WhatsApp", "error");
    }
  };

  const copyText = async () => {
    await Clipboard.setStringAsync(receiptText(client, settings));
    onClose();
    toast("Reçu copié dans le presse-papiers");
  };

  const shareNative = async () => {
    const message = receiptText(client, settings);
    try {
      if (Platform.OS === "web") {
        const nav = globalThis.navigator as Navigator | undefined;
        if (nav?.share) await nav.share({ text: message });
        else {
          await Clipboard.setStringAsync(message);
          toast("Partage indisponible : reçu copié");
        }
      } else {
        await Share.share({ message });
      }
      onClose();
    } catch {
      // user dismissed the share sheet
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable testID="receipt-sheet-backdrop" style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]} onPress={() => {}}>
          <View style={styles.handle} />
          <Text style={styles.title}>Reçu de {client.name}</Text>
          <Text style={styles.sub}>Articles, avances, totaux et ligne de paiement D17.</Text>
          <Option
            testID="receipt-share-pdf-button"
            icon="document-text"
            label={Platform.OS === "web" ? "Imprimer / enregistrer le PDF" : "Partager le reçu (PDF)"}
            hint="WhatsApp, Messenger, e-mail…"
            onPress={sharePdf}
            loading={busy}
            iconBg={colors.brandPrimary}
            iconColor={colors.onBrandPrimary}
          />
          <Option
            testID="receipt-share-text-button"
            icon="logo-whatsapp"
            label="Envoyer en texte sur WhatsApp"
            hint={textUrl ? `Au ${client.phone}` : "Numéro de téléphone manquant ou invalide"}
            onPress={shareText}
            disabled={!textUrl}
            iconBg="#1FA855"
            iconColor="#FFFFFF"
          />
          <View style={styles.row}>
            <SmallOption testID="receipt-copy-text-button" icon="copy-outline" label="Copier le texte" onPress={copyText} />
            <SmallOption testID="receipt-share-native-button" icon="share-outline" label="Partager le texte" onPress={shareNative} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

type OptionProps = {
  testID: string;
  icon: "document-text" | "logo-whatsapp";
  label: string;
  hint: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  iconBg: string;
  iconColor: string;
};

function Option({ testID, icon, label, hint, onPress, loading, disabled, iconBg, iconColor }: OptionProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [styles.option, (disabled || loading) && styles.disabled, pressed && styles.pressed]}
    >
      <View style={[styles.optIcon, { backgroundColor: iconBg }]}>
        <Ionicons name={icon} size={22} color={iconColor} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.optLabel}>{loading ? "Génération du reçu…" : label}</Text>
        <Text style={styles.optHint} numberOfLines={1}>
          {hint}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.muted} />
    </Pressable>
  );
}

function SmallOption({ testID, icon, label, onPress }: { testID: string; icon: "copy-outline" | "share-outline"; label: string; onPress: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable testID={testID} onPress={onPress} style={({ pressed }) => [styles.small, pressed && styles.pressed]}>
      <Ionicons name={icon} size={20} color={colors.onSurface} />
      <Text style={styles.smallLabel}>{label}</Text>
    </Pressable>
  );
}

const useStyles = makeStyles((c) => ({
  row: { flexDirection: "row", gap: spacing.md },
  small: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    backgroundColor: c.surface,
    borderRadius: radius.md,
    minHeight: 52,
  },
  smallLabel: { fontFamily: fonts.bodyBold, fontSize: 14, color: c.onSurface },
  backdrop: { flex: 1, backgroundColor: c.overlay, justifyContent: "flex-end" },
  sheet: {
    backgroundColor: c.surfaceSecondary,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: spacing.xl,
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  handle: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: c.borderStrong, marginBottom: spacing.sm },
  title: { fontFamily: fonts.bodyXBold, fontSize: 20, color: c.onSurface },
  sub: { fontFamily: fonts.body, fontSize: 14, color: c.muted, marginBottom: spacing.sm },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: c.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    minHeight: 68,
  },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.8 },
  optIcon: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  flex: { flex: 1 },
  optLabel: { fontFamily: fonts.bodyBold, fontSize: 15, color: c.onSurface },
  optHint: { fontFamily: fonts.body, fontSize: 13, color: c.muted },
}));
