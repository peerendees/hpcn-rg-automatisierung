This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Lokale Entwicklung

```bash
npm install
npm run dev
# → http://localhost:8080 (siehe package.json)
```

## Produktion (MVP) — Umgebungsvariable

Die Routen **`/api/approve-draft`** und **`/api/generate`** signieren die Freigabe mit einem Server-Geheimnis. Ohne gesetztes **`APPROVAL_SECRET`** schlagen Freigabe und Rechnungsexport in **Production** fehl (API antwortet mit Konfigurationsfehler).

| Variable | Erforderlich | Hinweis |
|----------|--------------|---------|
| `APPROVAL_SECRET` | **Ja**, sobald `NODE_ENV=production` | Zufällige, lange Zeichenkette (z. B. `openssl rand -hex 32`). Nicht committen. |

Das Geheimnis z. B. mit `openssl rand -hex 32` erzeugen, beim Hoster als Umgebungsvariable setzen und neu ausrollen.

Lokal ohne gesetzte Variable: es gibt einen **nur für Development** gedachten Fallback (unsicher, nie für Production nutzen).

## Betrieb und Umzug auf den HPCN-VPS

Heute läuft die App auf Vercel. Das Ziel ist das Coolify des HPCN-VPS, gebaut aus dem `Dockerfile`.
Ablauf, Prüfungen und Rückweg: [docs/betrieb/umschaltung-rgform.md](docs/betrieb/umschaltung-rgform.md).

```bash
docker build -t rgform .
docker run --rm -p 3000:3000 -e APPROVAL_SECRET="$(openssl rand -hex 32)" rgform
node scripts/pruefe-ablauf.mjs http://127.0.0.1:3000
```

## Vorlage DOCX

```bash
npm run build:template
```

Erzeugt `assets/templates/invoice-template.docx` aus `quellen/Vorlage-HPCN-Rechnung.docx`.

---

## Getting Started (create-next-app)

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!
