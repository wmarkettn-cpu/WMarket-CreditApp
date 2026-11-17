import { router } from "expo-router";
import { ComponentRef, useRef, useState } from "react";
import { Text, TextInput } from "react-native";

import { api } from "@/src/api";
import { Button } from "@/src/components/Button";
import { Field } from "@/src/components/Field";
import { FormScreen } from "@/src/components/FormScreen";
import { success } from "@/src/haptics";
import { fonts, makeStyles } from "@/src/theme";
import { useToast } from "@/src/toast";

type Errors = { current?: string; next?: string; confirm?: string; form?: string };
const PIN_RE = /^\d{4}$/;

export default function ChangePinScreen() {
  const styles = useStyles();
  const toast = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const nextRef = useRef<ComponentRef<typeof TextInput>>(null);
  const confirmRef = useRef<ComponentRef<typeof TextInput>>(null);

  const save = async () => {
    const e: Errors = {};
    if (!PIN_RE.test(current)) e.current = "Saisissez votre PIN actuel (4 chiffres)";
    if (!PIN_RE.test(next)) e.next = "Le nouveau PIN doit contenir 4 chiffres";
    else if (next === current) e.next = "Le nouveau PIN doit être différent de l'actuel";
    if (PIN_RE.test(next) && confirm !== next) e.confirm = "Les deux codes ne correspondent pas";
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      await api("/auth/change-pin", "POST", { current_pin: current, new_pin: next });
      success();
      toast("Code PIN modifié");
      router.back();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erreur";
      setErrors(msg.includes("actuel incorrect") ? { current: msg } : { form: msg });
    } finally {
      setBusy(false);
    }
  };

  const pinProps = { keyboardType: "number-pad" as const, maxLength: 4, secureTextEntry: true, big: true, placeholder: "••••" };

  return (
    <FormScreen testID="change-pin-screen" title="Changer le code PIN" subtitle="4 chiffres pour déverrouiller l'app">
      <Field
        {...pinProps}
        testID="change-pin-current-input"
        label="PIN actuel"
        value={current}
        autoFocus
        onChangeText={(t) => {
          setCurrent(t.replace(/\D/g, ""));
          setErrors({});
          if (t.length === 4) nextRef.current?.focus();
        }}
        error={errors.current}
      />
      <Field
        {...pinProps}
        ref={nextRef}
        testID="change-pin-new-input"
        label="Nouveau PIN"
        value={next}
        onChangeText={(t) => {
          setNext(t.replace(/\D/g, ""));
          setErrors((x) => ({ ...x, next: undefined, form: undefined }));
          if (t.length === 4) confirmRef.current?.focus();
        }}
        error={errors.next}
      />
      <Field
        {...pinProps}
        ref={confirmRef}
        testID="change-pin-confirm-input"
        label="Confirmer le nouveau PIN"
        value={confirm}
        onChangeText={(t) => {
          setConfirm(t.replace(/\D/g, ""));
          setErrors((x) => ({ ...x, confirm: undefined, form: undefined }));
        }}
        error={errors.confirm}
      />
      {!!errors.form && (
        <Text testID="change-pin-error" style={styles.error}>
          {errors.form}
        </Text>
      )}
      <Button testID="change-pin-save-button" label="Changer le PIN" onPress={save} loading={busy} />
    </FormScreen>
  );
}

const useStyles = makeStyles((c) => ({
  error: { fontFamily: fonts.bodySemi, fontSize: 14, color: c.errorText },
}));
