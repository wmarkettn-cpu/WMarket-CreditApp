import { apiUrl, authHeaders } from "@/lib/api";

/**
 * Sends an .xlsx file in the export format to the backend.
 * dryRun: true only analyses the file and returns the summary (nothing is written).
 */
export async function importExcel(file, { dryRun }) {
  let res;
  try {
    res = await fetch(apiUrl(`/import.xlsx?dry_run=${dryRun ? "true" : "false"}`), {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream", ...authHeaders() },
      body: file,
    });
  } catch {
    throw new Error("Connexion impossible. Vérifiez votre connexion internet.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(typeof data?.detail === "string" ? data.detail : "Échec de l'import");
  return data;
}
