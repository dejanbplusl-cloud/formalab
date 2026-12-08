/*
  FormaLab — licenca za Stripe plaćanja (6 mjeseci i 1 godina).
  GET  /api/license?session_id=cs_...&uid=...  -> upisuje licencu i vraća token + paket
  POST /api/license {action:"check", token}    -> provjera tokena
  Vercel env varijable: STRIPE_SECRET_KEY, LICENSE_SECRET, GOOGLE_SERVICE_ACCOUNT_JSON
*/
const crypto = require("crypto");
const G = require("../lib/gcp");

const PLAN_DAYS = { "6m": 183, "1y": 365 };
const RANK = { "6m": 1, "1y": 2, lifetime: 3 };
const DAY = 864e5;
const LIFETIME = 4102444800000;

const normPlan = (p) => (p === "12m" ? "1y" : p);
const higherPlan = (a, b) => ((RANK[b] || 0) > (RANK[a] || 0) ? b : (a || ""));

const secret = () => process.env.LICENSE_SECRET || "";
const stripeKey = () => process.env.STRIPE_SECRET_KEY || "";

function send(res, status, body) {
  res.setHeader("Cache-Control", "no-store");
  return res.status(status).json(body);
}

function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  try { return JSON.parse(req.body || "{}"); } catch (e) { return null; }
}

function sign(sid, exp) {
  const payload = Buffer.from(JSON.stringify({ sid, exp })).toString("base64url");
  const sig = crypto.createHmac("sha256", secret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

function readToken(token) {
  if (typeof token !== "string" || token.length > 1000 || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  const expected = crypto.createHmac("sha256", secret()).update(payload).digest("base64url");
  if (!sig || sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    return typeof data.exp === "number" ? data : null;
  } catch (e) {
    return null;
  }
}

async function stripeGet(path) {
  const r = await fetch(`https://api.stripe.com/v1${path}`, {
    headers: { Authorization: `Bearer ${stripeKey()}` },
  });
  if (!r.ok) return null;
  return r.json();
}

const isPaid = (s) => !!s && s.payment_status === "paid" && s.status === "complete";

module.exports = async (req, res) => {
  if (!secret() || !stripeKey()) return send(res, 500, { ok: false });

  if (req.method === "GET") {
    const q = req.query || {};
    const sid = q.session_id || "";
    const uid = q.uid || "";
    if (!/^cs_[A-Za-z0-9_]+$/.test(sid)) return send(res, 400, { ok: false });

    const s = await stripeGet(`/checkout/sessions/${sid}`);
    if (!isPaid(s)) return send(res, 200, { ok: false });
    const planOf = normPlan(s.metadata && s.metadata.plan);
    const days = PLAN_DAYS[planOf];
    if (!days) return send(res, 200, { ok: false });

    let exp;
    let plan;
    try {
      if (uid && s.client_reference_id === uid) {
        const cur = await G.getDoc(`users/${uid}/private/license`);
        const f = cur ? cur.fields : {};
        if (f.sid === s.id) {
          // već upisano: ne produžavaj ponovo
          exp = Number(f.exp) || 0;
          plan = f.plan || planOf;
        } else {
          const curExp = Number(f.exp) || 0;
          exp = curExp >= LIFETIME ? LIFETIME : Math.max(Date.now(), curExp) + days * DAY;
          plan = higherPlan(f.plan, planOf);
          await G.commit([{
            update: {
              name: G.docName(`users/${uid}/private/license`),
              fields: G.toFields({ ...f, exp, sid: s.id, plan, source: "stripe", updatedAt: new Date().toISOString() }),
            },
          }]);
        }
      } else {
        exp = s.created * 1000 + days * DAY;
        plan = planOf;
      }
    } catch (e) {
      console.error(e);
      return send(res, 500, { ok: false });
    }

    if (exp <= Date.now()) return send(res, 200, { ok: false, expired: true });
    return send(res, 200, { ok: true, token: sign(s.id, exp), exp, plan });
  }

  if (req.method === "POST") {
    const body = readBody(req);
    if (!body) return send(res, 400, { ok: false });
    if (body.action === "check") {
      const d = readToken(body.token);
      return d && d.exp > Date.now() ? send(res, 200, { ok: true, exp: d.exp }) : send(res, 200, { ok: false });
    }
    return send(res, 400, { ok: false });
  }

  return send(res, 405, { ok: false });
};
