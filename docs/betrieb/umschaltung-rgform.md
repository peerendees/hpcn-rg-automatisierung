# Umzug der Rechnungs-App von Vercel auf den HPCN-VPS

Stand 26.12.2026. Frist für alle Vercel-Reste: 31.01.2027.
Die Umstellung der Live-Adresse beginnt erst nach dem ausdrücklichen Go von Marcus.

Dieses Repo ist öffentlich. Hier stehen deshalb keine IP-Adressen, keine Prüfadresse und keine Zugangsdaten.
Das steht im Coolify des HPCN-VPS und in der internen Server-Übergabe.

## Was wo läuft

| | Vercel (heute live) | HPCN-VPS (Coolify, Caddy) |
|---|---|---|
| Adresse | `rgform.berent.ai` | Prüfadresse, mit Basic Auth und `noindex` |
| Bau | jeder Merge auf `main` geht sofort live | `Dockerfile`, Deploy von Hand in Coolify |
| Chromium | `@sparticuz/chromium` | Debian-Chromium im Image (`PUPPETEER_EXECUTABLE_PATH`) |
| PDF-Schrift | Open Sans | Open Sans (im Image erzwungen, siehe `docker/fonts-local.conf`) |
| `APPROVAL_SECRET` | eigenes | eigenes, neu erzeugt |

Die App speichert nichts. Es gibt keine Daten umzuziehen. Weil sich das Freigabe-Geheimnis unterscheidet, gilt eine
Freigabe von der alten Seite auf der neuen nicht: Positionen dort einfach neu freigeben.

## Prüfen

```bash
node scripts/pruefe-ablauf.mjs https://rgform.berent.ai
```

Mit Zugangsschutz den Zugang als Umgebungsvariable `PRUEF_ZUGANG` (`benutzer:passwort`) mitgeben, nicht als Argument.
Geprüft werden Startseite, CSV-Einlesen, Freigabe, DOCX, PDF, ZIP und die Sperren ohne gültige Freigabe.
Exit 0 heißt: alles bestanden.

## Vor der Umstellung

1. Entscheidungen von Marcus liegen vor: Go mit Zeitpunkt, Adresse, Zugangsschutz.
2. Im Coolify läuft der aktuelle Stand von `main`, das Prüfskript ist auf der Prüfadresse grün.
3. Den heutigen Wert des Eintrags `rgform` in Cloudflare (Zone `berent.ai`) notieren. Er ist der Rückweg.
4. Direkt vorher einmal ohne neue Domain ausrollen. Scheitert der Bau, erst das klären.
5. Zeitpunkt ohne laufende Rechnung wählen. Es ist mit einer Unterbrechung von wenigen Minuten zu rechnen.

## Umstellung

Reihenfolge einhalten: Caddy holt das Zertifikat erst, wenn der Name auf den VPS zeigt. Steht die Domain vorher in Coolify,
scheitern die Zertifikatsversuche, und Let's Encrypt bremst weitere Versuche aus.

1. **DNS:** In Cloudflare, Zone `berent.ai`, den A-Eintrag `rgform` auf die Adresse des HPCN-VPS ändern. Proxy bleibt aus
   (graue Wolke). Keinen anderen Eintrag anfassen.
2. **Abwarten**, bis der neue Wert ankommt (Gültigkeit des Eintrags am 26.12.2026: 30 Sekunden):
   `dig +short rgform.berent.ai`
3. **Coolify:** In der Anwendung `hpcn-rgform` unter „Domains“ `https://rgform.berent.ai` ergänzen, die Prüfadresse vorerst
   stehen lassen. „Redeploy“ auslösen, sonst übernimmt Caddy die Domain nicht. Ein voller Bau dauert rund drei Minuten.
4. **Zertifikat:** Caddy holt es selbst, das dauert in der Regel unter einer Minute.
   Vercel hat für die Adresse HSTS gesetzt. Browser lassen bis zum gültigen Zertifikat also keinen Aufruf zu, auch nicht
   mit „Trotzdem fortfahren“. Erst nach Schritt 5 Bescheid geben.
5. **Prüfen:**
   - `curl -sI https://rgform.berent.ai`: kein `server: Vercel` mehr. Mit Zugangsschutz Status 401, ohne 200.
   - Prüfskript gegen `https://rgform.berent.ai`: Exit 0.
   - Eine echte Rechnung im Browser als DOCX und PDF erzeugen und mit einer früheren vergleichen.

Basic Auth gilt in Coolify für die ganze Anwendung, nicht je Domain. Wird sie für die Live-Adresse ausgeschaltet, vorher die
Prüfadresse aus der Anwendung entfernen.

Wählt Marcus statt `rgform.berent.ai` eine Adresse unter `h-pcn.de`: dort einen neuen A-Eintrag anlegen (Proxy aus), dann ab
Schritt 2 gleich. Bestehende Einträge von `h-pcn.de` bleiben unberührt. Die alte Adresse kann bis zum Abschalten von Vercel
weiterlaufen.

## Rückweg

Vercel bleibt vollständig stehen, solange die Probezeit läuft.

1. In Cloudflare den A-Eintrag `rgform` auf den notierten alten Wert zurückstellen.
2. In Coolify `https://rgform.berent.ai` aus der Anwendung entfernen und neu ausrollen.
3. Prüfskript gegen `https://rgform.berent.ai` laufen lassen. `server: Vercel` ist wieder da.

## Vercel abschalten

Frühestens eine Woche nach der Umstellung, spätestens am 31.01.2027, und nur wenn in der Woche mindestens eine echte
Rechnung erzeugt wurde.

1. Domain `rgform.berent.ai` aus dem Vercel-Projekt entfernen.
2. Git-Verbindung des Vercel-Projekts trennen, damit Merges dort nichts mehr bauen.
3. Vercel-Projekt löschen. Das ist nicht umkehrbar und braucht ein eigenes Ja von Marcus.
4. Danach aufräumen: `@sparticuz/chromium`, die Vercel-Zweige in `lib/pdf-converter.ts` und `next.config.ts` entfernen.

## Betrieb

- **Neuer Stand:** Nach einem Merge in Coolify „Deploy“ auslösen. Es gibt noch keinen automatischen Deploy.
- **Repo wird privat:** Coolify holt den Code heute als öffentliches Repo. Vor dem Umstellen auf privat das Repo in der
  GitHub-App des HPCN-Coolify freigeben und die Quelle der Anwendung darauf ändern, sonst scheitert der nächste Bau.
- **Bau scheitert an einer Schrift:** `next/font` lädt die Schriften der Oberfläche beim Bauen von Google. Klappt das nicht,
  bricht der Bau ab, und der laufende Stand bleibt online. Einfach noch einmal ausrollen.
- **Healthcheck:** `/api/health` antwortet mit 503, solange `APPROVAL_SECRET` fehlt.
- **Chromium:** Die Version kommt beim Bau aus Debian. Sicherheitsstände gibt es also nur mit einem neuen Bau ohne Cache.
