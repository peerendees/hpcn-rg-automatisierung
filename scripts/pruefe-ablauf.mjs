/**
 * Prüft den ganzen Ablauf einer laufenden Instanz mit der Beispiel-CSV:
 * Startseite → CSV einlesen → Freigabe → DOCX, PDF und ZIP, dazu die Sperren ohne gültige Freigabe.
 *
 * Aufruf: node scripts/pruefe-ablauf.mjs <Basis-URL> [Ausgabeordner]
 * Zugangsschutz (Basic Auth): PRUEF_ZUGANG="benutzer:passwort" als Umgebungsvariable, wird nie ausgegeben.
 * Exit 0 = alles bestanden, 1 = mindestens eine Prüfung gescheitert, 2 = Aufruf falsch.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const [, , baseArg, outDir] = process.argv;
if (!baseArg) {
  console.error("Aufruf: node scripts/pruefe-ablauf.mjs <Basis-URL> [Ausgabeordner]");
  process.exit(2);
}
const base = baseArg.replace(/\/+$/, "");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const auth = process.env.PRUEF_ZUGANG
  ? { Authorization: `Basic ${Buffer.from(process.env.PRUEF_ZUGANG).toString("base64")}` }
  : {};

let failed = 0;
function check(name, ok, detail = "") {
  if (!ok) failed++;
  console.log(`${ok ? "OK    " : "FEHLER"} ${name}${detail ? ` (${detail})` : ""}`);
}

function call(path, init = {}) {
  return fetch(`${base}${path}`, {
    ...init,
    headers: { ...auth, ...init.headers },
    signal: AbortSignal.timeout(60_000),
  });
}
const postJson = (path, body) =>
  call(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

const home = await call("/");
const homeText = await home.text();
check("Startseite", home.status === 200 && homeText.includes("RG-FORM"), `HTTP ${home.status}`);
if (home.status === 401) process.exit(1);

const form = new FormData();
form.append(
  "csv",
  new Blob([readFileSync(join(root, "quellen", "beispiel-hpcn.csv"))], { type: "text/csv" }),
  "beispiel-hpcn.csv",
);
const parseRes = await call("/api/parse-csv", { method: "POST", body: form });
const parsed = await parseRes.json().catch(() => ({}));
const rows = parsed.results?.[0]?.rows ?? [];
check("CSV einlesen", parseRes.status === 200 && rows.length > 0, `${rows.length} Zeilen`);

const draft = {
  invoiceNumber: "PRUEFUNG-1",
  invoiceDate: "2026-01-15",
  projectTitle: "Prüflauf mit Umlauten äöüß €",
  includeKwDateBlock: true,
  lines: rows.map((r) => ({ ...r, overrideHoursText: null, rate: 70, rateUserOverride: false })),
};
const approveRes = await postJson("/api/approve-draft", draft);
const approved = await approveRes.json().catch(() => ({}));
check(
  "Freigabe",
  approveRes.status === 200 && Boolean(approved.approvalToken),
  approved.totals ? `brutto ${approved.totals.gross}` : `HTTP ${approveRes.status} ${approved.error ?? ""}`,
);

const generate = (extra) =>
  postJson("/api/generate", { ...draft, approvalToken: approved.approvalToken, ...extra });

const formats = [
  { outputFormat: "docx", ext: "docx", magic: "PK" },
  { outputFormat: "pdf", ext: "pdf", magic: "%PDF-" },
  { outputFormat: "both", ext: "zip", magic: "PK" },
];
if (outDir) mkdirSync(outDir, { recursive: true });

await Promise.all([
  ...formats.map(async ({ outputFormat, ext, magic }) => {
    const start = Date.now();
    const res = await generate({ outputFormat });
    const buf = Buffer.from(await res.arrayBuffer());
    const ok = res.status === 200 && buf.subarray(0, magic.length).toString("latin1") === magic;
    check(
      `Export ${ext}`,
      ok,
      ok
        ? `${buf.length} Bytes, ${Date.now() - start} ms`
        : `HTTP ${res.status} ${buf.subarray(0, 200).toString("utf8")}`,
    );
    if (ok && outDir) writeFileSync(join(outDir, `ergebnis.${ext}`), buf);
  }),
  generate({ outputFormat: "docx", approvalToken: "" }).then((r) =>
    check("Export ohne Freigabe gesperrt", r.status === 400, `HTTP ${r.status}`),
  ),
  generate({ outputFormat: "docx", invoiceNumber: "GEAENDERT" }).then((r) =>
    check("Export nach Änderung gesperrt", r.status === 403, `HTTP ${r.status}`),
  ),
]);

console.log(failed ? `\n${failed} Prüfung(en) gescheitert.` : "\nAlle Prüfungen bestanden.");
process.exit(failed ? 1 : 0);
