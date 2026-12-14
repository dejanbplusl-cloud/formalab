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
- **Plan treninga, 3-mjesečni program za masu i praćenje kilaža (`kg`)**:
  - Kartica na početnoj `#trainHomeCard` (`renderTrainHomeCard()`) sa 7-dnevnom trakom (`P U S Č P S N`), napretkom dana/sedmice i 1-klik ulazom.
  - Izbor fokusa u `renderTraining()`: **Maksimalna mišićna masa (3 mjeseca / 12 sedmica)** (`training.focus === "mass3m"`) ili **Uravnoteženi trening**.
  - 3-mjesečni ciklus (`cycleInfo()`): Mjesec 1 (Sedm. 1–4 Baza/tehnika, RIR 2), Mjesec 2 (Sedm. 5–8 Progresivno opterećenje, RIR 1–2), Mjesec 3 (Sedm. 9–12 Maksimalni rast, RIR 0–1) — volumen serija (`workoutScheme()`) automatski se prilagođava fazi i iskustvu, uz upozorenje i 1-klik dugme za **Suficit +300 kcal** u profilu ako cilj još nije na masi.
  - Unos podignutih kila (`kg`) i ponavljanja (`pon.`) uz svaku vježbu bez zatvaranja tastature (`updateExPerf()`), čuvanje u `trainLog[date].items[].logs[]`, prikaz zadnje kilaže (`Zadnje: X kg × Y`) s 1-klik ponavljanjem, automatsko poređenje (`↑ +kg`) i savjet za povećanje težine kad se dohvati gornja granica ponavljanja.
  - Tab **Napredak i kg** (`trTab === "progress"`, `exProgressMap()`): ukupni treninzi, podignuti volumen (`kg`), praćenje tjelesne težine (`training.wLog`, ažurira i `profile.weight`), napredak po svakoj vježbi (`Početak → Sada`, rekord `PR`, zadnji treninzi s grafičkom trakom) i historija treninga. Sve se čuva u `nb_training_v1` / `nb_trainlog_v1` i sinhronizuje u oblak. Tekstovi u `UI28` (bs/de/en).
- **Open Food Facts kao dodatni izvor**:
  - Pretraga lokalne baze (`pickerSearch`) radi dok korisnik kuca — Open Food Facts se **ne poziva** na svako slovo.
  - Posebno narandžasto dugme **„Traži u Open Food Facts“** (`offSearch()`) + skeniranje barkoda kamerom (`offScan()`, gdje preglednik podržava `BarcodeDetector`) + direktna provjera barkoda (`offLookup()`).
  - Prije ponude proizvoda (`offToFood()`), obavezno se provjerava da proizvod ima **kalorije** (`energy-kcal_100g` ili preračun iz kJ) i **sva tri makroa** (`proteins_100g`, `carbohydrates_100g`, `fat_100g`). Nepotpuni proizvodi se preskaču i prikazuje se njihov broj (`offSkipped`).
  - Jasne oznake izvora (`FormaLab baza`, `Moje namirnice`, `Zajednica`, `Open Food Facts`) u rezultatima pretrage, bazi i dnevniku, plus napomena o ODbL izvoru.
- **Ostale funkcije**:
  - Profil (`setupProfile()`) i moderan start u 4 koraka (`renderOnboard()`, `setupOnboard()`):
    - 1/4: izbor jezika (`Bosanski`, `Deutsch`, `English` uz `detectInitialLang()`), tema (svijetla/tamna), pregled pogodnosti (10 dana besplatno, offline, cloud).
    - 2/4: spol, starost, visina, težina, aktivnost, koraci + živi BMR i TDEE proračun.
    - 3/4: cilj (Održavanje, Deficit −300/−500/−750 ili prilagođeno polje, Suficit +250/+500 ili prilagođeno polje) uz živi pregled kalorija, makroa i preporučene vode.
    - 4/4: isključivo prijava / registracija (e-mail, Google) ili **Nastavi kao gost (10 dana besplatno)** (uklonjen lokalni start bez naloga i `Preskoči`). Ako korisnik nema Firebase sesiju na produkciji, start se ponovo otvara na koraku 4/4. Tekstovi u `UI24`, `UI25`, `UI26` (bs/de/en).
  - **Instalacija sa weba na svim uređajima**: `#installBtn` u zaglavlju, `#installBanner` u aplikaciji, te u bočnom meniju, „Sve kategorije“, „Podaci i historija“ i „Postavke“ (`setupInstall()`, `openInstallModal()`). Gdje je podržano (`beforeinstallprompt`) pokreće direktnu instalaciju; na iPhone/iPad Safariju, drugim mobilnim preglednicima i Desktop Safariju/Firefoxu otvara `#installModal` sa prepoznatim uređajem i tačnim uputama, plus dinamičkom PNG ikonom za iOS (`generateAppleIcon()`).
  - Početna (moderan stakleni izgled `.glass-card`, kalorije, prsten, makroi, obroci, voda sa 33 ml/kg vs 1 ml/kcal + aktivnost + koraci + trening dana).
  - Pametni unos slobodnim tekstom (`parseQuick()`, `stemWord()` za padeže i množinu), standardni unos sa jedinicama (`g`, `ml`, `komad S/M/L`), načinom pripreme i uljem, oznakom sirovo/pripremljeno.
  - 37 recepata, „Plan za danas“ (uzima preostale kalorije i makroe), „Plan ishrane (7 dana)“, baza hrane, zahtjev za globalnu bazu, historija 7 dana, izvoz/uvoz JSON, postavke (BS/DE/EN, svijetla/tamna/sistemska tema, proširena baza), bočni meni, kružni `+` meni, PWA (`sw.js`, `manifest.json`).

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

- **Prilagodba za telefon (preglednost i ergonomija, bez lijevog-desnog skrolovanja)**:
  - `html, body` sa `max-width:100%; overflow-x:clip`, `touch-action:manipulation`, `scroll-margin-top:76px` na sekcijama i `#pickerSelected`, `min-width:0` na grid/flex djeci i svim `input`/`select` poljima.
  - Jednoredno zbijeno zaglavlje (`h-14 sm:h-16`, kompaktno `#installBtn` s ikonom na uskim ekranima, `headerDateLabel()` prikazuje `DD.MM.` u tekućoj godini, `#todayBtn` se sakriva kad je već izabran „Danas“).
  - Početni pregled (`#pregled`): Kalorije pune širine + 3 makroa (`P`, `UH`, `M`) u jednom redu (`grid-cols-3`) na telefonu, pa je cijeli dnevni pregled vidljiv na prvom ekranu bez skrolovanja.
  - Pretraga hrane: Open Food Facts dugme i Skeniraj dugme stoje jedno uz drugo ispod polja pretrage; veće dodirne površine (`min-h-[54px]` za stavke baze, `32px` dugmad za brisanje, `54px` visina donje navigacije uz praćenje aktivne sekcije `setBottomNavActive()`).
  - Kartica Voda (`grid-cols-2 sm:grid-cols-4`, prelom u redu za ručni unos), polje za količinu (`flex-wrap`), 3-kolonske forme (`grid-cols-1 min-[360px]:grid-cols-3`), modali (`max-height:92dvh`, `-webkit-overflow-scrolling:touch`, ručka na vrhu na mobitelu) i automatsko sakrivanje `+` dugmeta kad je otvorena tastatura (`body.kbd`).
- **Pametno Back dugme na telefonu (`setupBackNav()`, `handleBackPress()`, `modalStack`, `UI27`)**:
  - Back unutar prostora zatvara samo taj aktivni sloj po redu: kružni `+` meni → bočni meni → kamera skener → najgornji otvoreni prozor (npr. detalj recepta zatvara se natrag na listu recepata) ili korak unazad u startnom podešavanju (`4/4 → 1/4`) → Open Food Facts rezultati → povratak iz `Unos`/`Dnevnik` natrag na `Početnu`.
  - Na **Početnoj** (ili zaključanom / 1. koraku): prvi Back prikazuje poruku *„Klikni još jednom ukoliko želiš izaći iz aplikacije.“* (`backExitAsk`, bs/de/en), a drugi Back unutar 2,5 sekunde izlazi iz aplikacije.
  - Linkovi u donjoj traci (`#pregled`, `#unos`, `#dnevnik`) i logo koriste `goToSection()` bez gomilanja hash-a u historiji preglednika; historija se naoružava na prvi dodir korisnika radi Chrome Android kompatibilnosti.

## Otvoreno / sljedeći koraci (Vercel + GitHub opcija A)
1. Commit `index.html` i `HANDOVER.md` na granu `main` u repozitoriju `dejanbplusl-cloud/formalab` → Vercel automatski objavljuje na `https://formalab3.vercel.app`.
2. Provjeriti na Vercelu jesu li postavljene varijable `STRIPE_SECRET_KEY` i `LICENSE_SECRET` (pa Redeploy).
3. Provjeriti u Firebase konzoli jesu li objavljena `firestore.rules` pravila i autorizovane domene (`formalab3.vercel.app`).
4. Testirati na telefonu: Back dugme u modalima (npr. Recepti → detalj recepta → Back → Back), bočnom meniju, Unosu/Dnevniku i dvostruki Back na Početnoj; start 1/4–4/4, dugme „Instaliraj“, odsustvo lijevog-desnog pomjeranja, izbor deficita/suficita, plan treninga i Open Food Facts pretragu na dugme.
