import { Ionicons } from "@react-native-vector-icons/ionicons";
import { useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/src/auth";
import { Button } from "@/src/components/Button";
import { failure, success, tap } from "@/src/haptics";
import { fonts, makeStyles, spacing, useTheme } from "@/src/theme";

const KEYS = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
  ["", "0", "del"],
];

export function PinLock() {
  const { status, submitPin, retry } = useAuth();
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [pin, setPin] = useState("");
  const [first, setFirst] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pinRef = useRef("");
  const firstRef = useRef<string | null>(null);
  const lockInput = useRef(false);
  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));
  const isSetup = status === "setup";

  const fail = (msg: string) => {
    setError(msg);
    failure();
    shake.value = withSequence(
      withTiming(-12, { duration: 50 }),
      withRepeat(withTiming(12, { duration: 80 }), 4, true),
      withTiming(0, { duration: 50 }),
    );
    lockInput.current = true;
    setTimeout(() => {
      pinRef.current = "";
      setPin("");
      lockInput.current = false;
    }, 350);
  };

  const update = (p: string) => {
    pinRef.current = p;
    setPin(p);
  };

  const complete = async (p: string) => {
    if (isSetup && !firstRef.current) {
      firstRef.current = p;
      setFirst(p);
      update("");
      return;
    }
    if (isSetup && firstRef.current !== p) {
      firstRef.current = null;
      setFirst(null);
      fail("Les codes ne correspondent pas. Recommencez.");
      return;
    }
    setBusy(true);
    lockInput.current = true;
    try {
      await submitPin(p);
      success();
    } catch (e) {
      fail(e instanceof Error ? e.message : "Erreur");
    } finally {
      setBusy(false);
      if (!pinRef.current) lockInput.current = false;
    }
  };

  const press = (k: string) => {
    if (lockInput.current) return;
    tap();
    if (k === "del") {
      update(pinRef.current.slice(0, -1));
      return;
    }
    if (pinRef.current.length >= 4) return;
    setError("");
    const next = pinRef.current + k;
    update(next);
    if (next.length === 4) complete(next);
  };

  if (status === "loading" || status === "error") {
    return (
      <View style={[styles.root, styles.centered]} testID="pin-loading-screen">
        {status === "loading" ? (
          <ActivityIndicator size="large" color={colors.brandPrimary} />
        ) : (
          <View style={styles.errorBox}>
            <Ionicons name="cloud-offline-outline" size={40} color={colors.muted} />
            <Text style={styles.subtitle}>Impossible de joindre le serveur.</Text>
            <Button testID="pin-retry-button" label="Réessayer" onPress={retry} />
          </View>
        )}
      </View>
    );
  }

  const title = isSetup ? (first ? "Confirmez votre code PIN" : "Créez votre code PIN") : "Entrez votre code PIN";
  const subtitle = isSetup ? "4 chiffres pour protéger vos crédits" : "Déverrouillez WMarket Crédits";

  return (
    <View testID="pin-lock-screen" style={[styles.root, { paddingTop: insets.top + spacing["2xl"], paddingBottom: insets.bottom + spacing.xl }]}>
      <View style={styles.top}>
        <View style={styles.logo}>
          <Ionicons name={isSetup ? "shield-checkmark" : "lock-closed"} size={30} color={colors.onBrandPrimary} />
        </View>
        <Text style={styles.brand}>WMarket Crédits</Text>
        <Text testID="pin-title" style={styles.title}>
          {title}
        </Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
        <Animated.View style={[styles.dots, shakeStyle]} testID="pin-dots">
          {[0, 1, 2, 3].map((i) => (
            <View
              key={i}
              style={[
                styles.dot,
                i < pin.length && { backgroundColor: error ? colors.error : colors.brandPrimary, borderColor: error ? colors.error : colors.brandPrimary },
              ]}
            />
          ))}
        </Animated.View>
        <View style={styles.errorSlot}>
          {busy ? (
            <ActivityIndicator color={colors.brandPrimary} />
          ) : (
            !!error && (
              <Text testID="pin-error-text" style={styles.error}>
                {error}
              </Text>
            )
          )}
        </View>
      </View>
      <View style={styles.pad}>
        {KEYS.map((row, ri) => (
          <View key={ri} style={styles.padRow}>
            {row.map((k, ki) =>
              k === "" ? (
                <View key={ki} style={styles.keyGhost} />
              ) : (
                <Pressable
                  key={ki}
                  testID={k === "del" ? "pin-key-delete" : `pin-key-${k}`}
                  onPress={() => press(k)}
                  style={({ pressed }) => [k === "del" ? styles.keyGhost : styles.key, pressed && styles.keyPressed]}
                >
                  {k === "del" ? (
                    <Ionicons name="backspace-outline" size={28} color={colors.onSurface} />
                  ) : (
                    <Text style={styles.keyText}>{k}</Text>
                  )}
                </Pressable>
              ),
            )}
          </View>
        ))}
      </View>
    </View>
  );
}

const KEY = 76;

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface, justifyContent: "space-between" },
  centered: { alignItems: "center", justifyContent: "center" },
  errorBox: { alignItems: "center", gap: spacing.lg, paddingHorizontal: spacing.xl },
  top: { alignItems: "center", paddingHorizontal: spacing.xl },
  logo: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: c.brandPrimary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
  },
  brand: { fontFamily: fonts.bodyBold, fontSize: 13, color: c.muted, letterSpacing: 1, textTransform: "uppercase" },
  title: { fontFamily: fonts.bodyXBold, fontSize: 24, color: c.onSurface, marginTop: spacing.lg, textAlign: "center" },
  subtitle: { fontFamily: fonts.body, fontSize: 15, color: c.muted, marginTop: spacing.xs, textAlign: "center" },
  dots: { flexDirection: "row", gap: spacing.lg, marginTop: spacing["2xl"] },
  dot: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: c.borderStrong },
  errorSlot: { height: 40, justifyContent: "center", marginTop: spacing.md },
  error: { fontFamily: fonts.bodySemi, fontSize: 14, color: c.errorText, textAlign: "center" },
  pad: { gap: spacing.lg, alignItems: "center" },
  padRow: { flexDirection: "row", gap: spacing.xl },
  key: {
    width: KEY,
    height: KEY,
    borderRadius: KEY / 2,
    backgroundColor: c.surfaceSecondary,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  keyGhost: { width: KEY, height: KEY, borderRadius: KEY / 2, alignItems: "center", justifyContent: "center" },
  keyPressed: { backgroundColor: c.surfaceTertiary, transform: [{ scale: 0.95 }] },
  keyText: { fontFamily: fonts.displayMedium, fontSize: 30, color: c.onSurface },
}));
