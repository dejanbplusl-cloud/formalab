/*
  FormaLab — zahtjevi za globalnu bazu namirnica.
  POST /api/foods, header: Authorization: Bearer <Firebase ID token>
  Korisnik:  submit  {food:{...}}              -> šalje zahtjev adminu (max 20 dnevno)
  Admin:     list, approve {id, en?, de?}, reject {id}, delete {id}
  Opciono obavještenje na Telegram: env TELEGRAM_BOT_TOKEN i TELEGRAM_CHAT_ID
  Odobrene namirnice idu u kolekciju globalFoods, koju čitaju svi korisnici.
*/
const crypto = require("crypto");
const G = require("../lib/gcp");

const CATS = [
  "Voće", "Povrće", "Meso i riba", "Mliječni proizvodi i jaja",
  "Žitarice i prilozi", "Orašasti plodovi i ulja", "Gotova jela i ostalo",
];
const DAILY_LIMIT = 20;

function send(res, status, body) {
  res.setHeader("Cache-Control", "no-store");
  return res.status(status).json(body);
}

function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  try { return JSON.parse(req.body || "{}"); } catch (e) { return null; }
}

const clip = (s, n) => String(s == null ? "" : s).trim().slice(0, n);
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : NaN; };
const r1 = (n) => Math.round(n * 10) / 10;
const hexId = (id) => typeof id === "string" && /^[a-f0-9]{16,40}$/.test(id);

/* Provjera unosa: vraća čistu namirnicu ili null */
function validateFood(src) {
  const name = clip(src.name, 80);
  if (name.length < 2) return null;
  const category = CATS.includes(src.category) ? src.category : CATS[6];
  const kcal = num(src.caloriesPer100g);
  const p = num(src.proteinPer100g);
  const c = num(src.carbsPer100g);
  const f = num(src.fatPer100g);
  if ([kcal, p, c, f].some((x) => Number.isNaN(x) || x < 0)) return null;
  if (kcal > 900 || p > 100 || c > 100 || f > 100 || p + c + f > 100.5) return null;

  const food = {
    name,
    category,
    caloriesPer100g: r1(kcal),
    proteinPer100g: r1(p),
    carbsPer100g: r1(c),
    fatPer100g: r1(f),
  };
  const unitLabel = clip(src.unitLabel, 40);
  const gpu = num(src.gramsPerUnit);
  if (unitLabel && gpu > 0 && gpu <= 2000) {
    food.unitLabel = unitLabel;
    food.gramsPerUnit = Math.round(gpu);
  }
  const dens = num(src.density);
  if (dens > 0 && dens <= 3) food.density = Math.round(dens * 1000) / 1000;
  return food;
}

async function notifyAdmin(food, email) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return;
  const unit = food.unitLabel
    ? `\nJedinica: ${food.unitLabel}${food.gramsPerUnit ? " ≈ " + food.gramsPerUnit + " g" : ""}`
    : "";
  const text =
    `Nova namirnica za bazu\n${food.name} (${food.category})\n` +
    `${food.caloriesPer100g} kcal • P ${food.proteinPer100g} • UH ${food.carbsPer100g} • M ${food.fatPer100g} /100 g` +
    `${unit}\nOd: ${email || "gost"}\nPregled: Moj profil → Admin → Zahtjevi`;
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chat, text: text.slice(0, 3500) }),
    });
  } catch (e) {
    console.error("telegram", e && e.message);
  }
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { ok: false, reason: "bad" });

  const body = readBody(req);
  if (!body) return send(res, 400, { ok: false, reason: "bad" });

  let user;
  try {
    user = await G.verifyIdToken((req.headers.authorization || "").replace(/^Bearer\s+/i, ""));
  } catch (e) {
    return send(res, 401, { ok: false, reason: "login" });
  }
  const isAdmin = !!process.env.ADMIN_UID && user.uid === process.env.ADMIN_UID;
  const forbid = () => send(res, 403, { ok: false, reason: "forbidden" });
  const bad = () => send(res, 400, { ok: false, reason: "bad" });
  const invalid = () => send(res, 200, { ok: false, reason: "invalid" });

  try {
    switch (body.action) {
      case "submit": {
        const food = validateFood(body.food || {});
        if (!food) return send(res, 400, { ok: false, reason: "bad" });

        const day = new Date().toISOString().slice(0, 10);
        const lim = await G.getDoc(`users/${user.uid}/private/foodLimit`);
        const used = lim && lim.fields.day === day ? Number(lim.fields.count) || 0 : 0;
        if (used >= DAILY_LIMIT) return send(res, 429, { ok: false, reason: "limit" });

        const now = new Date().toISOString();
        const id = crypto.randomBytes(10).toString("hex");
        await G.commit([
          {
            update: {
              name: G.docName(`users/${user.uid}/private/foodLimit`),
              fields: G.toFields({ day, count: used + 1 }),
            },
          },
          {
            update: {
              name: G.docName("foodRequests/" + id),
              fields: G.toFields({
                ...food,
                note: clip(body.note, 300),
                status: "new",
                uid: user.uid,
                email: user.email || "",
                createdAt: now,
              }),
            },
            currentDocument: { exists: false },
          },
        ]);
        await notifyAdmin(food, user.email);
        return send(res, 200, { ok: true });
      }

      case "list": {
        if (!isAdmin) return forbid();
        const page = await G.listDocs("foodRequests", 300);
        const items = page.docs.map((d) => ({ id: d.id, ...d.fields }));
        items.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
        return send(res, 200, { ok: true, items });
      }

      case "approve": {
        if (!isAdmin) return forbid();
        if (!hexId(body.id)) return bad();
        const r = await G.getDoc("foodRequests/" + body.id);
        if (!r) return invalid();
        if (r.fields.status === "approved") return send(res, 200, { ok: false, reason: "done" });
        const food = validateFood(r.fields);
        if (!food) return invalid();

        const gid = "g" + crypto.randomBytes(8).toString("hex");
        const en = clip(body.en, 80);
        const de = clip(body.de, 80);
        const now = new Date().toISOString();
        await G.commit([
          {
            update: {
              name: G.docName("globalFoods/" + gid),
              fields: G.toFields({
                ...food,
                ...(en ? { en } : {}),
                ...(de ? { de } : {}),
                addedAt: now,
                fromRequest: body.id,
              }),
            },
            currentDocument: { exists: false },
          },
          {
            update: {
              name: G.docName("foodRequests/" + body.id),
              fields: G.toFields({ ...r.fields, status: "approved", globalId: gid, decidedAt: now }),
            },
            currentDocument: { updateTime: r.updateTime },
          },
        ]);
        return send(res, 200, { ok: true, globalId: gid });
      }

      case "reject": {
        if (!isAdmin) return forbid();
        if (!hexId(body.id)) return bad();
        const r = await G.getDoc("foodRequests/" + body.id);
        if (!r) return invalid();
        await G.commit([{
          update: {
            name: G.docName("foodRequests/" + body.id),
            fields: G.toFields({ ...r.fields, status: "rejected", decidedAt: new Date().toISOString() }),
          },
          currentDocument: { updateTime: r.updateTime },
        }]);
        return send(res, 200, { ok: true });
      }

      case "delete": {
        if (!isAdmin) return forbid();
        if (!hexId(body.id)) return bad();
        await G.commit([{ delete: G.docName("foodRequests/" + body.id) }]);
        return send(res, 200, { ok: true });
      }

      default:
        return bad();
    }
  } catch (e) {
    const msg = String((e && e.message) || "");
    if (msg.includes("ALREADY_EXISTS") || msg.includes("FAILED_PRECONDITION")) {
      return send(res, 200, { ok: false, reason: "conflict" });
    }
    console.error(e);
    return send(res, 500, { ok: false, reason: "other" });
  }
};
