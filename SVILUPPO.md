# Oltreconfini: guida per sviluppatori

Sito, prenotazioni e pannello del ristorante, tutto su **Cloudflare Workers**. Non c'è un server, non c'è un database esterno e non c'è un framework.

## In breve

```
Browser ──► Cloudflare (oltreconfini.it)
              ├─ file statici  public/             sito HTML/CSS/JS vanilla, nessuna build
              └─ Worker        src/index.js        /api /pannello /dati /foto /evento
                     └─ Durable Object «Oltreconfini»  SQLite, giurisdizione UE: tutti i dati
```

- **Deploy:** automatico con Workers Builds a ogni push sul branch collegato su GitHub. Non serve `wrangler deploy`.
- **In locale:** `npm install`, poi `npx wrangler dev`. Il Durable Object locale parte vuoto.

## Dove si trova cosa

| File | Cosa fa |
|---|---|
| `wrangler.jsonc` | Configurazione: asset, rotte gestite dal Worker (`run_worker_first`), Durable Object, cron ogni minuto, domini |
| `src/index.js` | Router del Worker e classe Durable Object: rotte, lavori programmati, email in arrivo, link `/evento/<nome>` |
| `src/backend.js` | Logica: prenotazioni, posti liberi, pannello, permessi. È il **vecchio Google Apps Script** quasi invariato |
| `src/gas.js` | Shim delle API Apps Script sopra SQLite: `SpreadsheetApp`, `PropertiesService`, `CacheService`, `MailApp`… |
| `src/pannello.html` | Pannello: single-page app in JS vanilla; `google.script.run` è uno shim che chiama `POST /pannello/api` |
| `src/google.js` | Login al pannello con Google (OpenID Connect) e sessioni |
| `src/posta.js` | Invio delle email con Resend (versione HTML più testo) |
| `src/push.js` | Notifiche Web Push (VAPID e cifratura RFC 8291) |
| `src/auto.js` | Colonne «(auto)» e traduzioni con Gemini |
| `src/email-recensioni.js` | Lettura delle email di Google con le recensioni (arrivano a `recensioni@`) |
| `public/index.html` | Sito in italiano. `en/`, `de/`, `fr/` sono **copie** con lo stesso JavaScript |
| `public/menu/`, `public/digitale/` | Menù e menù digitale (QR) |
| `public/prenotazione/` | Pagina della singola prenotazione (link nell'email di conferma) |
| `public/_redirects` | Redirect statici (`/prenota`, `/natale`…) |
| `scripts/csp.mjs` | Ricalcola gli hash della CSP (`npm run csp`) |
| `scripts/importa.mjs` | Importazione iniziale dai vecchi fogli Google (non serve più) |

## I dati

- **Tutto sta nel Durable Object, in SQLite.** Tabelle principali:
  - `fogli`: ogni «foglio» è una riga, con `ss` (id), `nome` della scheda e `dati` (matrice JSON);
  - `prop`: impostazioni, persone e chiavi;
  - `file`: foto;
  - `sessioni`: login al pannello;
  - `posta`: coda delle email.
- **Il sito legge i fogli in CSV** da `/dati/d/<id>?sheet=<scheda>`, nello stesso formato dei vecchi fogli Google. Gli id sono in `public/index.html` (`SHEET_MENU`, `SHEET_SPEC`…).
- **Le prenotazioni** passano da `/api` (`doGet` e `doPost` in `backend.js`).

## Modifiche comuni

### Testo o stile del sito
1. Modifica `public/index.html` e le copie in `en/`, `de/` e `fr/`. I testi tradotti sono nell'oggetto `T` (`it:{…}`, `en:{…}`…).
2. Se hai toccato uno `<script>` inline, esegui **`npm run csp`**. Senza gli hash aggiornati il browser blocca lo script e la pagina non funziona.

### Nuova rotta o API
1. In `src/index.js` aggiungi la rotta nel `fetch` del Durable Object.
2. Aggiungi il percorso alla regex della rotta, in fondo al file (`export default`).
3. Aggiungi il percorso a `run_worker_first` in `wrangler.jsonc`.

### Logica di prenotazioni o pannello
- In `src/backend.js` cerca per nome. Prenotazioni: `prPrenota_`, `prDisp_`, `prAzione_`, `prControlla`. Pannello: `api` (dispatcher), `apiPrenSalva_`, `apiPersonaSalva_`. Permessi: `puoP_`.
- Le funzioni chiamabili dal pannello passano dal dispatcher `api(k, fn, args)`.

### Nuova sezione del pannello
- In `src/pannello.html`, l'oggetto `SEZ` definisce sezioni e campi.

## Segreti (Cloudflare → Worker → Impostazioni → Variabili, tipo Secret)

`OWNER_EMAIL`, `ADMIN_TOKEN`, `GEMINI_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `RESEND_API_KEY`. Non vanno mai nel repository.

## Attenzioni

- **CSP:** dopo ogni modifica a uno script inline serve `npm run csp`. Lo script confronta con l'ultimo commit, quindi va eseguito **prima** del commit.
- **Quattro copie del sito:** una modifica al JavaScript va fatta in `index.html`, `en/`, `de/` e `fr/`.
- **Mancano i test automatici:** prova in locale e poi sul sito, facendo una prenotazione di prova e annullandola.
- **Cron ogni minuto:** l'invio delle email, i ritardi e i promemoria passano da `programmati()` in `src/index.js`.
- **Backup:** `copiaRiserva` gira ogni notte alle 3.
