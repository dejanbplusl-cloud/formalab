/*
  FormaLab — Stripe Checkout za plan (6 ili 12 mjeseci).
  Vercel env varijable:
    STRIPE_SECRET_KEY  — sk_test_... (test) ili sk_live_... (pravi novac)
    SITE_URL           — https://formalab3.vercel.app (bez kose crte na kraju)
  Cijene su u eurima, u centima: 500 = 5,00 €, 800 = 8,00 €.
*/
const PLANS = {
  "6m": { amount: 500, name: "FormaLab — 6 months access" },
  "12m": { amount: 800, name: "FormaLab — 12 months access" },
};

function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  try { return JSON.parse(req.body || "{}"); } catch (e) { return null; }
}

function send(res, status, body) {
  res.setHeader("Cache-Control", "no-store");
  return res.status(status).json(body);
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { ok: false });

  const key = process.env.STRIPE_SECRET_KEY;
  const host = req.headers.host ? `https://${req.headers.host}` : "";
  const base = (process.env.SITE_URL || host).replace(/\/$/, "");
  if (!key || !base) return send(res, 500, { ok: false });

  const body = readBody(req);
  if (!body) return send(res, 400, { ok: false });
  const plan = PLANS[body.plan];
  if (!plan) return send(res, 400, { ok: false });

  const fields = [
    ["mode", "payment"],
    ["line_items[0][quantity]", "1"],
    ["line_items[0][price_data][currency]", "eur"],
    ["line_items[0][price_data][unit_amount]", String(plan.amount)],
    ["line_items[0][price_data][product_data][name]", plan.name],
    ["metadata[plan]", body.plan],
    ["cancel_url", `${base}/index.html?cancelled=1`],
  ];
  if (/^[A-Za-z0-9_-]{6,128}$/.test(body.uid || "")) fields.push(["client_reference_id", body.uid]);
  if (typeof body.email === "string" && body.email.length <= 254 && /^\S+@\S+\.\S+$/.test(body.email)) {
    fields.push(["customer_email", body.email.toLowerCase()]);
  }
  const parts = fields.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`);
  // {CHECKOUT_SESSION_ID} mora ostati doslovan, Stripe ga sam zamjenjuje
  parts.push(`success_url=${encodeURIComponent(`${base}/index.html?paid=`)}{CHECKOUT_SESSION_ID}`);

  try {
    const r = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: parts.join("&"),
    });
    const s = await r.json().catch(() => ({}));
    if (!r.ok || !s.url) return send(res, 502, { ok: false });
    return send(res, 200, { ok: true, url: s.url });
  } catch (e) {
    return send(res, 500, { ok: false });
  }
};
