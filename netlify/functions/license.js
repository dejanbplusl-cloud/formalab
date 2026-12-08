/*
  FormaLab — licenca za Stripe plaćanja (6 i 12 mjeseci).
  GET  ?session_id=cs_...&uid=...  -> upisuje licencu na server (users/{uid}/private/license) i vraća token
  POST {action:"check", token}     -> provjera tokena
  Env varijable: STRIPE_SECRET_KEY, LICENSE_SECRET, GOOGLE_SERVICE_ACCOUNT_JSON
*/
const crypto = require("crypto");
const G = require("../shared/gcp");

const PLAN_DAYS = { "6m": 183, "12m": 365 };
const DAY = 864e5;
const LIFETIME = 4102444800000;

const json = (statusCode, body) => ({
  statusCode,
  headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  body: JSON.stringify(body),
});

const secret = () => process.env.LICENSE_SECRET || "";
const stripeKey = () => process.env.STRIPE_SECRET_KEY || "";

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

exports.handler = async (event) => {
  if (!secret() || !stripeKey()) return json(500, { ok: false });

  if (event.httpMethod === "GET") {
    const q = event.queryStringParameters || {};
    const sid = q.session_id || "";
    const uid = q.uid || "";
    if (!/^cs_[A-Za-z0-9_]+$/.test(sid)) return json(400, { ok: false });

    const s = await stripeGet(`/checkout/sessions/${sid}`);
    if (!isPaid(s)) return json(200, { ok: false });
    const plan = s.metadata && s.metadata.plan;
    const days = PLAN_DAYS[plan];
    if (!days) return json(200, { ok: false });

    let exp;
    try {
      if (uid && s.client_reference_id === uid) {
        const cur = await G.getDoc(`users/${uid}/private/license`);
        const f = cur ? cur.fields : {};
        if (f.sid === s.id) {
          exp = Number(f.exp) || 0; // već upisano, ne produžavaj ponovo
        } else {
          const curExp = Number(f.exp) || 0;
          exp = curExp >= LIFETIME ? LIFETIME : Math.max(Date.now(), curExp) + days * DAY;
          await G.commit([{
            update: {
              name: G.docName(`users/${uid}/private/license`),
              fields: G.toFields({ exp, sid: s.id, source: "stripe", updatedAt: new Date().toISOString() }),
            },
          }]);
        }
      } else {
        exp = s.created * 1000 + days * DAY;
      }
    } catch (e) {
      console.error(e);
      return json(500, { ok: false });
    }

    if (exp <= Date.now()) return json(200, { ok: false, expired: true });
    return json(200, { ok: true, token: sign(s.id, exp), exp });
  }

  if (event.httpMethod === "POST") {
    let body;
    try { body = JSON.parse(event.body || "{}"); } catch (e) { return json(400, { ok: false }); }
    if (body.action === "check") {
      const d = readToken(body.token);
      return d && d.exp > Date.now() ? json(200, { ok: true, exp: d.exp }) : json(200, { ok: false });
    }
  }

  return json(405, { ok: false });
};
