import { Ionicons } from "@react-native-vector-icons/ionicons";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api";
import { Button } from "@/src/components/Button";
import { EmptyState } from "@/src/components/EmptyState";
import { formatDT, initials } from "@/src/format";
import { fonts, makeStyles, radius, spacing, useTheme } from "@/src/theme";
import { ClientSummary } from "@/src/types";

export default function ClientsScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setSearch(text.trim()), 250);
    return () => clearTimeout(t);
  }, [text]);

  const q = useQuery({
    queryKey: ["clients", search],
    queryFn: () => api<ClientSummary[]>(`/clients?q=${encodeURIComponent(search)}`),
    placeholderData: keepPreviousData,
  });

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.md }]}>
        <View style={styles.titleRow}>
          <View>
            <Text style={styles.title}>Clients</Text>
            <Text style={styles.count} testID="clients-count">
              {q.data ? `${q.data.length} client${q.data.length > 1 ? "s" : ""}` : " "}
            </Text>
          </View>
          <Pressable testID="clients-add-button" onPress={() => router.push("/client-form")} style={styles.addBtn}>
            <Ionicons name="add" size={28} color={colors.onBrandPrimary} />
          </Pressable>
        </View>
        <View style={styles.search}>
          <Ionicons name="search" size={20} color={colors.muted} />
          <TextInput
            testID="clients-search-input"
            value={text}
            onChangeText={setText}
            placeholder="Rechercher par nom ou téléphone"
            placeholderTextColor={colors.muted}
            style={styles.searchInput}
            returnKeyType="search"
            autoCorrect={false}
          />
          {!!text && (
            <Pressable testID="clients-search-clear" onPress={() => setText("")} hitSlop={10}>
              <Ionicons name="close-circle" size={20} color={colors.muted} />
            </Pressable>
          )}
        </View>
      </View>

      {q.isLoading ? (
        <ActivityIndicator style={styles.loader} color={colors.brandPrimary} />
      ) : q.isError ? (
        <EmptyState
          testID="clients-error"
          icon="cloud-offline-outline"
          title="Erreur de chargement"
          message={q.error.message}
          action={<Button testID="clients-retry-button" label="Réessayer" onPress={() => q.refetch()} />}
        />
      ) : (
        <FlatList
          testID="clients-list"
          data={q.data}
          keyExtractor={(c) => c.id}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor={colors.muted} />}
          ListEmptyComponent={
            search ? (
              <EmptyState testID="clients-search-empty" icon="search" title="Aucun résultat" message={`Aucun client ne correspond à « ${search} »`} />
            ) : (
              <EmptyState
                testID="clients-empty"
                icon="book-outline"
                title="Aucun client ajouté"
                message="Ajoutez votre premier client pour commencer à suivre ses crédits."
                action={<Button testID="clients-empty-add-button" label="Ajouter un client" icon="person-add" onPress={() => router.push("/client-form")} />}
              />
            )
          }
          renderItem={({ item }) => <ClientRow client={item} />}
        />
      )}
    </View>
  );
}

function ClientRow({ client }: { client: ClientSummary }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const owes = client.reste > 0;
  return (
    <Pressable
      testID={`client-row-${client.id}`}
      onPress={() => router.push(`/client/${client.id}`)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={[styles.avatar, { backgroundColor: owes ? colors.warningSoft : colors.surfaceTertiary }]}>
        <Text style={[styles.avatarText, { color: owes ? colors.warningText : colors.onSurfaceTertiary }]}>{initials(client.name)}</Text>
      </View>
      <View style={styles.rowBody}>
        <Text style={styles.name} numberOfLines={1}>
          {client.name}
        </Text>
        <Text style={styles.phone} numberOfLines={1}>
          {client.phone || "Pas de téléphone"}
        </Text>
      </View>
      <View style={styles.rowRight}>
        <Text testID={`client-row-reste-${client.id}`} style={[styles.reste, { color: owes ? colors.warningText : colors.successText }]}>
          {owes ? formatDT(client.reste) : "Soldé"}
        </Text>
        {owes && <Text style={styles.resteLabel}>reste</Text>}
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.surface },
  header: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, gap: spacing.md, backgroundColor: c.surface },
  titleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: spacing.sm },
  title: { fontFamily: fonts.bodyXBold, fontSize: 32, color: c.onSurface },
  count: { fontFamily: fonts.bodySemi, fontSize: 13, color: c.muted },
  addBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center" },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    height: 52,
    borderRadius: radius.md,
    backgroundColor: c.surfaceTertiary,
    paddingHorizontal: spacing.lg,
  },
  searchInput: { flex: 1, fontFamily: fonts.body, fontSize: 16, color: c.onSurface, height: 52 },
  loader: { marginTop: spacing["2xl"] },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, gap: spacing.sm },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: c.surfaceSecondary,
    borderRadius: radius.md,
    padding: spacing.md,
    minHeight: 72,
  },
  pressed: { opacity: 0.8 },
  avatar: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: fonts.bodyBold, fontSize: 16 },
  rowBody: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.bodyBold, fontSize: 16, color: c.onSurface },
  phone: { fontFamily: fonts.body, fontSize: 13, color: c.muted },
  rowRight: { alignItems: "flex-end" },
  reste: { fontFamily: fonts.display, fontSize: 17 },
  resteLabel: { fontFamily: fonts.body, fontSize: 11, color: c.muted },
}));
