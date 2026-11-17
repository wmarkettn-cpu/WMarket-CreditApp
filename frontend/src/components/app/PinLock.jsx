import { CloudOff, Delete, Loader2, Lock, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/app/Primitives";
import { useAuth } from "@/lib/auth";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"];

function usePinEntry() {
  const { status, submitPin } = useAuth();
  const isSetup = status === "setup";
  const [pin, setPin] = useState("");
  const [first, setFirst] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);
  const pinRef = useRef("");
  const firstRef = useRef(null);
  const lockInput = useRef(false);

  const update = (p) => {
    pinRef.current = p;
    setPin(p);
  };

  const fail = (msg) => {
    setError(msg);
    setShake((s) => s + 1);
    lockInput.current = true;
    setTimeout(() => {
      update("");
      lockInput.current = false;
    }, 350);
  };

  const complete = async (p) => {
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
    } catch (e) {
      fail(e instanceof Error ? e.message : "Erreur");
    } finally {
      setBusy(false);
      if (!pinRef.current) lockInput.current = false;
    }
  };

  const press = (k) => {
    if (lockInput.current) return;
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

  return { isSetup, pin, first, error, busy, shake, press };
}

export function PinLock() {
  const { status, retry } = useAuth();
  if (status === "loading" || status === "error") {
    return (
      <div data-testid="pin-loading-screen" className="flex min-h-screen items-center justify-center bg-[#F2F2F7]">
        {status === "loading" ? (
          <Loader2 className="h-8 w-8 animate-spin text-[#1C1C1E]" />
        ) : (
          <div className="flex flex-col items-center gap-4 px-6">
            <CloudOff className="h-10 w-10 text-[#8E8E93]" />
            <p className="text-[15px] text-[#8E8E93]">Impossible de joindre le serveur.</p>
            <Button testId="pin-retry-button" label="Réessayer" onClick={retry} />
          </div>
        )}
      </div>
    );
  }
  return <PinPad />;
}

function PinPad() {
  const { isSetup, pin, first, error, busy, shake, press } = usePinEntry();
  const pressRef = useRef(press);
  pressRef.current = press;

  const onKey = useCallback((e) => {
    if (/^\d$/.test(e.key)) pressRef.current(e.key);
    else if (e.key === "Backspace") pressRef.current("del");
  }, []);

  useEffect(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onKey]);

  const title = isSetup ? (first ? "Confirmez votre code PIN" : "Créez votre code PIN") : "Entrez votre code PIN";
  const subtitle = isSetup ? "4 chiffres pour protéger vos crédits" : "Déverrouillez WMarket Crédits";
  const Icon = isSetup ? ShieldCheck : Lock;

  return (
    <main data-testid="pin-lock-screen" className="flex min-h-screen flex-col items-center justify-center gap-10 bg-[#F2F2F7] px-6 py-10">
      <div className="wm-rise flex flex-col items-center text-center">
        <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-[20px] bg-[#1C1C1E]">
          <Icon className="h-8 w-8 text-white" />
        </div>
        <p className="text-[13px] font-bold uppercase tracking-[1px] text-[#8E8E93]">WMarket Crédits</p>
        <h1 data-testid="pin-title" className="mt-4 text-2xl font-extrabold text-[#1C1C1E]">
          {title}
        </h1>
        <p className="mt-1 text-[15px] text-[#8E8E93]">{subtitle}</p>
        <div key={shake} data-testid="pin-dots" className={`mt-8 flex gap-4 ${shake ? "wm-shake" : ""}`} aria-label={`${pin.length} chiffres saisis`}>
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className={`h-[18px] w-[18px] rounded-full border-2 transition-colors ${
                i < pin.length ? (error ? "border-[#FF3B30] bg-[#FF3B30]" : "border-[#1C1C1E] bg-[#1C1C1E]") : "border-[#C7C7CC]"
              }`}
            />
          ))}
        </div>
        <div className="mt-3 flex h-10 items-center justify-center" aria-live="assertive">
          {busy ? (
            <Loader2 className="h-5 w-5 animate-spin text-[#1C1C1E]" />
          ) : (
            !!error && (
              <p data-testid="pin-error-text" className="text-sm font-semibold text-[#D70015]">
                {error}
              </p>
            )
          )}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-x-6 gap-y-4">
        {KEYS.map((k, i) =>
          k === "" ? (
            <span key={i} className="h-[76px] w-[76px]" />
          ) : (
            <button
              key={i}
              type="button"
              data-testid={k === "del" ? "pin-key-delete" : `pin-key-${k}`}
              aria-label={k === "del" ? "Effacer" : k}
              onClick={() => press(k)}
              className={`wm-focus flex h-[76px] w-[76px] items-center justify-center rounded-full transition-all duration-100 active:scale-95 ${
                k === "del" ? "hover:bg-[#E5E5EA]" : "bg-white shadow-[0_2px_4px_rgba(0,0,0,0.06)] hover:bg-[#FAFAFC] active:bg-[#E5E5EA]"
              }`}
            >
              {k === "del" ? <Delete className="h-7 w-7 text-[#1C1C1E]" /> : <span className="wm-display-medium text-[30px] text-[#1C1C1E]">{k}</span>}
            </button>
          ),
        )}
      </div>
      <p className="hidden text-[13px] text-[#8E8E93] sm:block">Astuce : vous pouvez taper le code au clavier.</p>
    </main>
  );
}
