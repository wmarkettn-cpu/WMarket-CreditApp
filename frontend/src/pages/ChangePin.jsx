import { useRef, useState } from "react";

import { Field } from "@/components/app/Field";
import { FormScreen } from "@/components/app/FormScreen";
import { Button } from "@/components/app/Primitives";
import { api } from "@/lib/api";
import { useGoBack } from "@/lib/nav";
import { useToast } from "@/lib/toast";

const PIN_RE = /^\d{4}$/;
const pinProps = { inputMode: "numeric", maxLength: 4, type: "password", big: true, placeholder: "••••", autoComplete: "off" };

export default function ChangePinPage() {
  const toast = useToast();
  const goBack = useGoBack("/parametres");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const nextRef = useRef(null);
  const confirmRef = useRef(null);

  const save = async (ev) => {
    ev.preventDefault();
    const e = {};
    if (!PIN_RE.test(current)) e.current = "Saisissez votre PIN actuel (4 chiffres)";
    if (!PIN_RE.test(next)) e.next = "Le nouveau PIN doit contenir 4 chiffres";
    else if (next === current) e.next = "Le nouveau PIN doit être différent de l'actuel";
    if (PIN_RE.test(next) && confirm !== next) e.confirm = "Les deux codes ne correspondent pas";
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      await api("/auth/change-pin", "POST", { current_pin: current, new_pin: next });
      toast("Code PIN modifié");
      goBack();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erreur";
      setErrors(msg.includes("actuel incorrect") ? { current: msg } : { form: msg });
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormScreen testId="change-pin-screen" title="Changer le code PIN" subtitle="4 chiffres pour déverrouiller l'app" fallback="/parametres">
      <form onSubmit={save} className="flex flex-col gap-5" noValidate>
        <Field
          {...pinProps}
          testId="change-pin-current-input"
          label="PIN actuel"
          value={current}
          autoFocus
          onChange={(e) => {
            const t = e.target.value.replace(/\D/g, "");
            setCurrent(t);
            setErrors({});
            if (t.length === 4) nextRef.current?.focus();
          }}
          error={errors.current}
        />
        <Field
          {...pinProps}
          ref={nextRef}
          testId="change-pin-new-input"
          label="Nouveau PIN"
          value={next}
          onChange={(e) => {
            const t = e.target.value.replace(/\D/g, "");
            setNext(t);
            setErrors((x) => ({ ...x, next: undefined, form: undefined }));
            if (t.length === 4) confirmRef.current?.focus();
          }}
          error={errors.next}
        />
        <Field
          {...pinProps}
          ref={confirmRef}
          testId="change-pin-confirm-input"
          label="Confirmer le nouveau PIN"
          value={confirm}
          onChange={(e) => {
            setConfirm(e.target.value.replace(/\D/g, ""));
            setErrors((x) => ({ ...x, confirm: undefined, form: undefined }));
          }}
          error={errors.confirm}
        />
        {!!errors.form && (
          <p data-testid="change-pin-error" className="text-sm font-semibold text-[#D70015]">
            {errors.form}
          </p>
        )}
        <Button testId="change-pin-save-button" type="submit" label="Changer le PIN" loading={busy} />
      </form>
    </FormScreen>
  );
}
