# FormaLab: stanje projekta (za nastavak rada)

> Ako ovo čitaš u novom razgovoru: prvo pročitaj cijeli fajl, pa provjeri stvarni kod (`index.html`, `api/`, `lib/`) prije bilo kakve izmjene. Ne pretpostavljaj da je nešto urađeno, provjeri u fajlu.

## Osnovno
- **Aplikacija:** FormaLab, praćenje kalorija i makroa. Jedan HTML fajl (`index.html`), Tailwind CDN, vanilla JS. Jezici: BS (zadano je EN), DE, EN.
- **Adresa:** https://formalab3.vercel.app
- **Hosting:** Vercel, povezan sa GitHub repozitorijumom `formalab` (grana `main`). Svaki commit = automatski deploy.
- **Baza i prijava:** Firebase projekat `formalab-ee707` (Authentication: E-mail, Google, Anonim; Firestore).
- **Serverske funkcije:** `api/*.js` (Vercel rute), zajednička pomoć u `lib/gcp.js`.
- **Ne brisati Vercel projekat** (gube se varijable i domena).

## Varijable okruženja (Vercel → Settings → Environment Variables)
| Ime | Stanje | Namjena |
|---|---|---|
| GOOGLE_SERVICE_ACCOUNT_JSON | postavljena | servisni nalog za Firestore |
| ADMIN_UID | postavljena | UID admin naloga |
| SITE_URL | postavljena | https://formalab3.vercel.app |
| STRIPE_SECRET_KEY | **NIJE postavljena** | plaćanje (6 mjeseci, 1 godina) |
| LICENSE_SECRET | **NIJE postavljena** | potpisivanje licenci (min. 32 znaka) |
| TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID | opciono | obavještenja o zahtjevima za bazu |

Nakon promjene varijable: Deployments → ⋯ → Redeploy.

## Šta je urađeno (uključujući nedavne izmjene)
- Probni period od 10 dana, vođen na serveru (`api/access.js`). Nakon isteka aplikacija je zaključana, osim plaćanja, gutschein unosa, prijave i izvoza.
- Planovi: 6 mjeseci i 1 godina (Stripe, `api/create-checkout.js`, `api/license.js`). Lifetime samo preko gutschein koda.
- Gutschein kodovi i admin konzola u „Moj profil“ (samo ADMIN_UID nalog): kreiranje, lista, brisanje, upravljanje pristupom.
- Prijava e-mailom, registracija, Google (u prozoru, uz preusmjeravanje kao rezervu) i gost. Početno podešavanje: podaci → cilj → prijava → plan.
- Sinhronizacija u oblaku i offline rad (Firestore offline keš, spajanje lokalnih i oblačnih podataka).
- Baza hrane: oko 320 namirnica, sa engleskim i njemačkim nazivima. Zahtjevi korisnika za nove namirnice (`api/foods.js`), admin ih odobrava.
- Oznaka „Sirovo / Pripremljeno / Gotov proizvod“ je zasnovana na nazivu namirnice (heuristika, može pogriješiti).
- 37 recepata sa makroima iz baze. Plan ishrane za 7 dana i plan za danas (uzima u obzir preostale kalorije i makroe).
- Postavke: jezik, izgled (svijetao, taman, prema uređaju), zadani obrok, proširena baza, izvoz, dijeljenje, uvoz.
- Kružni meni (+) dolje desno, seitenleiste (☰) sa grupama, datum u zaglavlju, uključen prostor za plutajuće dugme.
- Autorska napomena „Kreirano od strane Dejan Mitrović“ (BS / DE / EN): u podnožju, u postavkama i na sperrbildschirmu.
- Unos vode: kartica na početnoj, ručni unos (ml, dl, l) i poništavanje zadnjeg unosa. Preporuka je veća vrijednost od 33 ml/kg i 1 ml/kcal, uz aktivnost i trening. Sinhronizuje se zadnjih 120 dana (polje `water`).
- Plan treninga (`renderTraining()` u `index.html`, kartica u „Sve kategorije“ i u meniju): broj dana 1–6, iskustvo, mjesto (teretana / kod kuće), podjela automatski ili ručno (cijelo tijelo, klasični split, gornji/donji, Push/Pull, Push/Pull/Noge, PPL + gornji/donji). Preporuka po broju dana je u `WK_OPTIONS` (prva stavka). Postavke su u `nb_training_v1` i sinhronizuju se u polje `training`.
- Dnevnik treninga: kvačica uz svaku vježbu, bilježi se za izabrani datum (zadano danas). Kartica treninga pokazuje „Urađeno x/y“, a ispod je lista zadnjih 12 urađenih treninga. Podaci su u `nb_trainlog_v1` (po datumu: `{u, items:[{s, day, done[], n, p}]}`) i sinhronizuju se u polje `trainLog` (novija izmjena po datumu pobjeđuje).
- Open Food Facts (`offSearch()`, `offLookup()`, `offScan()` u `index.html`): u „Dodaj namirnicu“ dugme traži po nazivu ili broju barkoda iz polja za pretragu, a drugo dugme skenira kamerom (BarcodeDetector, samo gdje ga pregledač podržava). Izabrani proizvod ide u `customFoods` sa id-jem `o` + barkod. Barkod: `/api/v2/product/{kod}.json` (provjereno, radi). Naziv: prvo `https://search.openfoodfacts.org/search?q=…` (vraća `hits`, brend kao lista oznaka), a ako ne odgovori, `/cgi/search.pl` (vraća `products`). Stari `search.pl` nije odgovarao na probne pozive sa servera. Nije provjereno iz pregledača da li noviji servis dozvoljava CORS. Bez ključa. OFF vodi v2 kao zastario ali podržan, pa je kasnije moguća migracija na v3. Limit: 10 pretraga i 15 proizvoda u minuti po korisniku, zato nema pretrage dok se kuca.

## Otvoreno, po prioritetu
1. **Stripe varijable** (`STRIPE_SECRET_KEY`, `LICENSE_SECRET`) nisu postavljene. Dugmad za plaćanje ne rade dok se ne dodaju, pa Redeploy.
2. **Google prijava.** U Google Cloud konzoli (projekat `formalab-ee707`, OAuth Web client) provjeriti:
   - Authorized redirect URI: `https://formalab-ee707.firebaseapp.com/__/auth/handler`
   - Authorized JavaScript origins: `https://formalab3.vercel.app`, `https://formalab-ee707.firebaseapp.com`, `http://localhost`
   - Greška `redirect_uri_mismatch` ranije je bila zbog pogrešnog `authDomain` u kodu. Ispravljeno je u `index.html`.
3. **Firestore pravila** (`firestore.rules`) moraju biti objavljena u konzoli (Firestore → Regeln → Veröffentlichen).
4. **Test na telefonu.** Ništa od novih funkcija još nije testirano na uređaju. Prioritet: prijava, sinhronizacija, probni period, gutschein, offline rad.
5. Rezepti: 37 od planiranih 200.
6. Telegram obavještenja: opciono.

## Poznata ograničenja
- Zaključavanje po isteku probe: lokalni podaci se mogu čitati offline. Potpuna zaštita znači da sadržaj dolazi sa servera.
- Sirovo/pripremljeno se određuje iz naziva. Pogrešne oznake se ispravljaju u `basisOf()` i u `COOKED_RE`.
- Plan ishrane i plan za danas nisu medicinski savjet.
- Google prijava u instaliranoj aplikaciji (ikona na početnom ekranu) može biti problematična. Prvo prijava u običnom pregledaču.

## Pravila rada
- Komunikacija sa korisnikom na bosanskom.
- Izmjene samo tamo gdje su potrebne, bez prepisivanja cijelog `index.html`.
- Prije izmjene provjeriti stvarni kod (grep), ne oslanjati se na pretpostavke.
- Kad se nešto doda ili riješi, ažurirati ovaj fajl.
- Uvijek provjeriti da su nove funkcije povezane (npr. `setupX()` poziv u `DOMContentLoaded`) i da ID-jevi postoje u HTML-u.
- Nikad ne tražiti ni ne ispisivati tajne vrijednosti (JSON ključ, Stripe ključ, LICENSE_SECRET, Telegram token).
