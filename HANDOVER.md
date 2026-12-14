# FormaLab: stanje projekta (za nastavak rada)

Adresa: https://formalab3.vercel.app · Vercel projekat `formalab3` · GitHub `formalab`, grana `main`.

## Šta je urađeno u ovoj verziji (`index.html`)

- **Probni period 10 dana i zaključavanje poslije isteka**:
  - `ensureTrialStart()`, `trialDaysLeft()`, `hasAccess()`, `refreshAccess()`, `checkAccessServer()` (`/api/access`).
  - Tokom probe prikazuje žuti banner „Probni period: još X dana“; nakon 10 dana dodaje `body.locked` (skriva aplikaciju) i otvara `#paywall` ekran za otključavanje (prijava/registracija, planovi 6 mjeseci €5 / 1 godina €8, gutschein kod, izvoz kopije).
- **Registracija, prijava i cloud sinhronizacija**:
  - Firebase Authentication (e-mail prijava, registracija i nadogradnja gosta na e-mail račun, reset lozinke, Google prijava sa popup/redirect podrškom, gostujući režim).
  - Cloud Firestore sinhronizacija (`users/{uid}`, `users/{uid}/days/{YYYY-MM-DD}`, `globalFoods`, privatne licence/proba) + offline keš (`enablePersistence`).
  - Admin konzola u „Moj profil“ (za `ADMIN_UID` preko `/api/vouchers` i `/api/foods`): kreiranje i brisanje gutscheina, pregled korisnika i dodjela/ukidanje pristupa, odobravanje/odbijanje zahtjeva za bazu namirnica.
- **Plan treninga i dnevnik treninga**:
  - `renderTraining()`, `WK_OPTIONS`, `WK_SPLITS`, `WK_EX` (teretana i kod kuće za sve splitove i 1–6 dana sedmično), `toggleTrainEx()`.
  - Kvačice po vježbi i datumu (`nb_trainlog_v1`), prikaz urađeno `a/b`, lista zadnjih 12 urađenih treninga, sinhronizovano u oblak.
- **Open Food Facts kao dodatni izvor**:
  - Pretraga lokalne baze (`pickerSearch`) radi dok korisnik kuca — Open Food Facts se **ne poziva** na svako slovo.
  - Posebno narandžasto dugme **„Traži u Open Food Facts“** (`offSearch()`) + skeniranje barkoda kamerom (`offScan()`, gdje preglednik podržava `BarcodeDetector`) + direktna provjera barkoda (`offLookup()`).
  - Prije ponude proizvoda (`offToFood()`), obavezno se provjerava da proizvod ima **kalorije** (`energy-kcal_100g` ili preračun iz kJ) i **sva tri makroa** (`proteins_100g`, `carbohydrates_100g`, `fat_100g`). Nepotpuni proizvodi se preskaču i prikazuje se njihov broj (`offSkipped`).
  - Jasne oznake izvora (`FormaLab baza`, `Moje namirnice`, `Zajednica`, `Open Food Facts`) u rezultatima pretrage, bazi i dnevniku, plus napomena o ODbL izvoru.
- **Ostale funkcije**:
  - Profil (`setupProfile()`) i početno podešavanje (`setupOnboard()`): izbor spola, dobi, visine, težine, aktivnosti, koraka i cilja (Održavanje, Deficit −300/−500/−750 ili prilagođeno polje, Suficit +250/+500 ili prilagođeno polje) uz živi proračun kalorija i makroa. Tekstovi za onboarding su u `UI24` (bs/de/en).
  - Početna (kalorije, prsten, makroi, obroci, voda sa 33 ml/kg vs 1 ml/kcal + aktivnost + koraci + trening dana).
  - Pametni unos slobodnim tekstom (`parseQuick()`), standardni unos sa jedinicama (`g`, `ml`, `komad S/M/L`), načinom pripreme i uljem, oznakom sirovo/pripremljeno.
  - 37 recepata, „Plan za danas“ (uzima preostale kalorije i makroe), „Plan ishrane (7 dana)“, baza hrane, zahtjev za globalnu bazu, historija 7 dana, izvoz/uvoz JSON, postavke (BS/DE/EN, svijetla/tamna/sistemska tema, proširena baza), bočni meni, kružni `+` meni, PWA instalacija (`sw.js`, `manifest.json`).

## Podaci i `localStorage` ključevi
Sačuvana je puna kompatibilnost sa postojećim ključevima:
`nb_profile_v1`, `nb_custom_v1`, `nb_logs_v1`, `nb_extra_v1`, `nb_theme_v1`, `nb_lang`, `nb_default_meal`, `nb_water_v1`, `nb_meal_plan`, `nb_training_v1`, `nb_trainlog_v1`, `nb_global_foods`, `nb_trial_start`, `nb_unlocked`, `nb_license_exp`, `nb_lic_plan`, `nb_onboarded`, `nb_synced_uid`, `nb_pushed_hashes`.

## Šta nije testirano (jer se aplikacija ne može pokrenuti iz chata)
- Pokretanje u stvarnom pregledniku i na telefonu (iOS/Android).
- Uživo Firebase registracija, Google prijava i Firestore sinhronizacija sa tvojim projektom `formalab-ee707`.
- Vercel rute uživo (`/api/access`, `/api/vouchers`, `/api/foods`, `/api/create-checkout`, `/api/license`). Napomena iz prethodnog stanja: `STRIPE_SECRET_KEY` i `LICENSE_SECRET` možda još nisu postavljeni na Vercelu (dok se ne dodaju, plaćanje karticom vraća poruku da nije podešeno, a gutschein radi).
- CORS odziv `https://search.openfoodfacts.org/search` iz preglednika (rezerva je `/cgi/search.pl`).
- Skeniranje barkoda kamerom (`BarcodeDetector`).
- Tačan izgled na manjim ekranima i kompatibilnost sa starim `localStorage` unosima iz prethodne verzije.

- **Prilagodba za telefon (bez lijevog-desnog skrolovanja)**:
  - `html, body` sa `max-width:100%; overflow-x:clip`, `touch-action:manipulation`, `min-width:0` na grid/flex djeci i svim `input`/`select` poljima.
  - Zbijeno zaglavlje (`headerDateLabel()` prikazuje `DD.MM.` u tekućoj godini, `#todayBtn` se sakriva kad je već izabran „Danas“, `<input type="date">` ograničen sa `overflow-hidden`).
  - Kartica Voda (`grid-cols-2 sm:grid-cols-4`, prelom u redu za ručni unos), polje za količinu (`flex-wrap`), 3-kolonske forme (`grid-cols-1 min-[360px]:grid-cols-3`), modali (`max-height:92dvh`, `overflow-x:hidden`) i automatsko sakrivanje `+` dugmeta kad je otvorena tastatura (`body.kbd`).

## Otvoreno / sljedeći koraci (Vercel + GitHub opcija A)
1. Commit `index.html` i `HANDOVER.md` na granu `main` u repozitoriju `dejanbplusl-cloud/formalab` → Vercel automatski objavljuje na `https://formalab3.vercel.app`.
2. Provjeriti na Vercelu jesu li postavljene varijable `STRIPE_SECRET_KEY` i `LICENSE_SECRET` (pa Redeploy).
3. Provjeriti u Firebase konzoli jesu li objavljena `firestore.rules` pravila i autorizovane domene (`formalab3.vercel.app`).
4. Testirati na telefonu: da nema pomjeranja lijevo-desno, registraciju, 10-dnevni banner/zaključavanje, izbor deficita/suficita, plan treninga i Open Food Facts pretragu na dugme.
