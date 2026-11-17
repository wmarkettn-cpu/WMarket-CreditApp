import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ComponentRef, useEffect, useRef, useState } from "react";
import { Text, TextInput } from "react-native";

import { api } from "@/src/api";
import { Button } from "@/src/components/Button";
import { Field } from "@/src/components/Field";
import { FormScreen } from "@/src/components/FormScreen";
import { success } from "@/src/haptics";
import { queryClient } from "@/src/query-client";
import { fonts, makeStyles } from "@/src/theme";
import { useToast } from "@/src/toast";
import { ClientDetail, ClientSummary } from "@/src/types";

export default function ClientForm() {
  const { id, from } = useLocalSearchParams<{ id?: string; from?: string }>();
  const styles = useStyles();
  const toast = useToast();
  const existing = useQuery({ queryKey: ["client", id], queryFn: () => api<ClientDetail>(`/clients/${id}`), enabled: !!id });
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [nameError, setNameError] = useState("");
  const [busy, setBusy] = useState(false);
  const phoneRef = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (existing.data) {
      setName(existing.data.name);
      setPhone(existing.data.phone);
      setNote(existing.data.note);
    }
  }, [existing.data]);

  const save = async () => {
    if (!name.trim()) {
      setNameError("Le nom est obligatoire");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = { name: name.trim(), phone: phone.trim(), note: note.trim() };
      const res = id
        ? await api<ClientDetail>(`/clients/${id}`, "PUT", body)
        : await api<ClientSummary>("/clients", "POST", body);
      await queryClient.invalidateQueries();
      success();
      toast(id ? "Client modifié" : "Client ajouté");
      if (id || from === "picker") router.back();
      else router.replace(`/client/${res.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur");
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormScreen testID="client-form-screen" title={id ? "Modifier le client" : "Nouveau client"}>
      <Field
        testID="client-form-name-input"
        label="Nom du client *"
        value={name}
        onChangeText={(t) => {
          setName(t);
          setNameError("");
        }}
        placeholder="Ex : Ahmed Ben Ali"
        autoFocus={!id}
        autoCapitalize="words"
        returnKeyType="next"
        onSubmitEditing={() => phoneRef.current?.focus()}
        error={nameError}
      />
      <Field
        ref={phoneRef}
        testID="client-form-phone-input"
        label="Téléphone (optionnel)"
        value={phone}
        onChangeText={setPhone}
        placeholder="Ex : 22 123 456"
        keyboardType="phone-pad"
      />
      <Field
        testID="client-form-note-input"
        label="Note (optionnel)"
        value={note}
        onChangeText={setNote}
        placeholder="Ex : voisin, paie en fin de mois"
        multiline
      />
      {!!error && (
        <Text testID="client-form-error" style={styles.error}>
          {error}
        </Text>
      )}
      <Button testID="client-form-save-button" label={id ? "Enregistrer" : "Ajouter le client"} onPress={save} loading={busy} />
    </FormScreen>
  );
}

const useStyles = makeStyles((c) => ({
  error: { fontFamily: fonts.bodySemi, fontSize: 14, color: c.errorText },
}));
