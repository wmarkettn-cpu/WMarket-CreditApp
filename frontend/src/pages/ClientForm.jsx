import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";

import { Field } from "@/components/app/Field";
import { FormScreen } from "@/components/app/FormScreen";
import { Button } from "@/components/app/Primitives";
import { api } from "@/lib/api";
import { useGoBack } from "@/lib/nav";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/lib/toast";

export default function ClientFormPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const from = params.get("from");
  const navigate = useNavigate();
  const goBack = useGoBack(id ? `/clients/${id}` : "/clients");
  const toast = useToast();
  const existing = useQuery({ queryKey: ["client", id], queryFn: () => api(`/clients/${id}`), enabled: !!id });
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [nameError, setNameError] = useState("");
  const [busy, setBusy] = useState(false);
  const phoneRef = useRef(null);

  useEffect(() => {
    if (existing.data) {
      setName(existing.data.name);
      setPhone(existing.data.phone);
      setNote(existing.data.note);
    }
  }, [existing.data]);

  const save = async (ev) => {
    ev.preventDefault();
    if (!name.trim()) {
      setNameError("Le nom est obligatoire");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = { name: name.trim(), phone: phone.trim(), note: note.trim() };
      const res = id ? await api(`/clients/${id}`, "PUT", body) : await api("/clients", "POST", body);
      await queryClient.invalidateQueries();
      toast(id ? "Client modifié" : "Client ajouté");
      if (id || from === "picker") goBack();
      else navigate(`/clients/${res.id}`, { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur");
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormScreen testId="client-form-screen" title={id ? "Modifier le client" : "Nouveau client"} fallback={id ? `/clients/${id}` : "/clients"}>
      <form onSubmit={save} className="flex flex-col gap-5" noValidate>
        <Field
          testId="client-form-name-input"
          label="Nom du client *"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setNameError("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              phoneRef.current?.focus();
            }
          }}
          placeholder="Ex : Ahmed Ben Ali"
          autoFocus={!id}
          autoCapitalize="words"
          error={nameError}
        />
        <Field
          ref={phoneRef}
          testId="client-form-phone-input"
          label="Téléphone (optionnel)"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Ex : 22 123 456"
          type="tel"
          inputMode="tel"
        />
        <Field
          testId="client-form-note-input"
          label="Note (optionnel)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Ex : voisin, paie en fin de mois"
          multiline
        />
        {!!error && (
          <p data-testid="client-form-error" className="text-sm font-semibold text-[#D70015]">
            {error}
          </p>
        )}
        <Button testId="client-form-save-button" type="submit" label={id ? "Enregistrer" : "Ajouter le client"} loading={busy} />
      </form>
    </FormScreen>
  );
}
