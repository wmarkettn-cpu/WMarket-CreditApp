import * as Sharing from "expo-sharing";
import { File, Paths } from "expo-file-system";
import { Platform } from "react-native";

import { apiUrl, authHeaders } from "@/src/api";
import { todayISO } from "@/src/format";

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** Downloads the Excel export from the backend and shares it (download on web). */
export async function exportExcel(): Promise<void> {
  const today = todayISO();
  const name = `WMarket_Credits_${today}.xlsx`;
  const url = apiUrl(`/export.xlsx?today=${today}`);

  if (Platform.OS === "web") {
    const res = await fetch(url, { headers: authHeaders() });
    if (!res.ok) throw new Error("Échec de l'export");
    const href = URL.createObjectURL(await res.blob());
    const doc = (globalThis as any).document;
    const a = doc.createElement("a");
    a.href = href;
    a.download = name;
    doc.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 2000);
    return;
  }

  const file = await File.downloadFileAsync(url, new File(Paths.cache, name), { headers: authHeaders(), idempotent: true });
  if (!(await Sharing.isAvailableAsync())) throw new Error("Partage indisponible sur cet appareil");
  await Sharing.shareAsync(file.uri, { mimeType: XLSX, UTI: "org.openxmlformats.spreadsheetml.sheet", dialogTitle: name });
}
