# FormaLab: deploy

Produkcija: https://formalab3.vercel.app
Hosting: Vercel (povezan sa GitHub repozitorijumom, grana `main`)

## Svaka izmjena
1. Izmijeni fajlove u mapi projekta.
2. Otvori GitHub Desktop, provjeri listu promjena i upiši kratak opis.
3. Klikni **Commit to main**, pa **Push origin**.
4. Vercel sam objavi novu verziju (1 do 2 minute). Provjeri **Deployments**: status mora biti **Ready**.

Nikad ne briši Vercel projekat, jer se time brišu varijable okruženja i domena.

## Šta ide na GitHub
index.html, sw.js, manifest.json, icon.svg, icons/, privacy.html, api/, lib/, vercel.json, firestore.rules, .gitignore, DEPLOY.md

## Šta NIKAD ne ide na GitHub
- JSON ključ servisnog naloga (`*firebase-adminsdk*.json`). Ide samo u Vercel varijablu `GOOGLE_SERVICE_ACCOUNT_JSON`.
- Stripe tajni ključ (`sk_…`), `LICENSE_SECRET`, Telegram token. Samo Vercel varijable.
- Mapa `netlify/` i fajl `netlify.toml` (stari, ignorisani).

## Vercel varijable okruženja (Settings → Environment Variables)
| Ime | Tip | Napomena |
|---|---|---|
| GOOGLE_SERVICE_ACCOUNT_JSON | Secret | cijeli JSON ključ |
| ADMIN_UID | Secret | tvoj Firebase UID |
| SITE_URL | Config | https://formalab3.vercel.app |
| STRIPE_SECRET_KEY | Secret | sk_test_… ili sk_live_… |
| LICENSE_SECRET | Secret | nasumičan tekst, najmanje 32 znaka |
| TELEGRAM_BOT_TOKEN | Secret | opciono |
| TELEGRAM_CHAT_ID | Config | opciono |

Promjena varijable se primjenjuje tek na novi deploy: **Deployments → ⋯ → Redeploy**.

## Firebase
- Autorizovane domene: `formalab3.vercel.app` i `localhost` (mora biti dodano, vidi ispod).
- Nakon promjene adrese projekta na Vercelu, ažuriraj SITE_URL i dodaj novu adresu u Authentication → Einstellungen → Autorisierte Domains.
- Pravila baze: sadržaj `firestore.rules` objavljen (Firestore → Regeln → Veröffentlichen).
- Servisni nalog: Projekteinstellungen → Dienstkonten. Ključ se generiše samo ako ga nemaš.

## Rotacija ključa servisnog naloga (ako je ključ izgubljen ili izložen)
1. Firebase → Projekteinstellungen → Dienstkonten → **Neuen privaten Schlüssel generieren**.
2. Na Vercelu zamijeni vrijednost `GOOGLE_SERVICE_ACCOUNT_JSON` novim sadržajem.
3. Redeploy.
4. U Google Cloud konzoli (IAM → Dienstkonten) obriši stari ključ.
5. Obriši preuzeti JSON fajl sa računara.

## Provjera nakon deploya
- https://formalab3.vercel.app/api/vouchers treba da vrati 405.
- Prijava, admin konzola u Moj profil, gutschein kod i sinhronizacija rade.
