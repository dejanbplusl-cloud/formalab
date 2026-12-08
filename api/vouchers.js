/*
  FormaLab — Gutschein kodovi i admin konzola.
  POST /api/vouchers, header: Authorization: Bearer <Firebase ID token>
  Korisnik:           me, redeem
  Admin (ADMIN_UID):  create, list, revoke, users, grant, revoke_access
  Planovi: "6m" (183 dana), "1y" (365 dana), "lifetime" (vječno)
  Kodovi se u bazi čuvaju samo kao SHA-256 hash.
*/
const crypto = require("crypto");
const G = require("../lib/gcp");

const DAY = 864e5;
const LIFETIME = 4102444800000; // 2100-01-01
const DAYS = { "6m": 183, "1y": 365 };
const PLAN_OK = ["6m", "1y", "lifetime"];
/* Paket koji se prikazuje je najviši kupljeni (lifetime > 1y > 6m) */
const RANK = { "6m": 1, "1y": 2, lifetime: 3 };
const higherPlan = (a, b) => ((RANK[b] || 0) > (RANK[a] || 0) ? b : (a || ""));
const ALPHA = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; // bez 0, O, 1, I, L

function send(res, status, body) {
  res.setHeader("Cache-Control", "no-store");
  return res.status(status).json(body);
}

function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  try { return JSON.parse(req.body || "{}"); } catch (e) { return null; }
}

const normalize = (c) => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const hashCode = (c) => crypto.createHash("sha256").update("fl1:" + normalize(c)).digest("hex");
const validUid = (u) => typeof u === "string" && /^[A-Za-z0-9_-]{6,128}$/.test(u);

function newCode() {
  const b = crypto.randomBytes(16);
  let s = "";
  for (let i = 0; i < 16; i++) s += ALPHA[b[i] % ALPHA.length];
  return s.match(/.{4}/g).join("-");
}

/* Novi kraj pristupa: lifetime ostaje vječan, inače se dodaju dani na postojeći kraj */
function addAccess(curExp, plan) {
  if (plan === "lifetime" || curExp >= LIFETIME) return LIFETIME;
  return Math.max(Date.now(), curExp) + DAYS[plan] * DAY;
}

async function currentLicense(uid) {
  const d = await G.getDoc(`users/${uid}/private/license`);
  return { fields: d ? d.fields : {}, exp: d ? Number(d.fields.exp) || 0 : 0 };
}

async function writeLicense(uid, cur, patch) {
  const fields = { ...cur.fields, ...patch, updatedAt: new Date().toISOString() };
  await G.commit([{ update: { name: G.docName(`users/${uid}/private/license`), fields: G.toFields(fields) } }]);
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { ok: false, reason: "bad" });

  const body = readBody(req);
  if (!body) return send(res, 400, { ok: false, reason: "bad" });

  const authHeader = req.headers.authorization || "";
  let user;
  try {
    user = await G.verifyIdToken(authHeader.replace(/^Bearer\s+/i, ""));
  } catch (e) {
    return send(res, 401, { ok: false, reason: "login" });
  }
  const isAdmin = !!process.env.ADMIN_UID && user.uid === process.env.ADMIN_UID;
  const deny = () => send(res, 403, { ok: false, reason: "forbidden" });
  const bad = () => send(res, 400, { ok: false, reason: "bad" });
  const invalid = () => send(res, 200, { ok: false, reason: "invalid" });

  try {
    switch (body.action) {
      case "me":
        return send(res, 200, { ok: true, isAdmin });

      case "redeem": {
        if (normalize(body.code).length !== 16) return invalid();
        const h = hashCode(body.code);
        const v = await G.getDoc("vouchers/" + h);
        if (!v) return invalid();
        if (v.fields.used === true) return send(res, 200, { ok: false, reason: "used" });
        const plan = v.fields.plan;
        if (!PLAN_OK.includes(plan)) return invalid();

        const cur = await currentLicense(user.uid);
        const exp = addAccess(cur.exp, plan);
        const now = new Date().toISOString();
        await G.commit([
          {
            update: {
              name: G.docName("vouchers/" + h),
              fields: G.toFields({ ...v.fields, used: true, usedBy: user.uid, usedAt: now }),
            },
            currentDocument: { updateTime: v.updateTime },
          },
          {
            update: {
              name: G.docName(`users/${user.uid}/private/license`),
              fields: G.toFields({ ...cur.fields, exp, plan: higherPlan(cur.fields.plan, plan), source: "voucher", updatedAt: now }),
            },
          },
        ]);
        return send(res, 200, { ok: true, exp, plan: higherPlan(cur.fields.plan, plan), lifetime: exp >= LIFETIME });
      }

      case "create": {
        if (!isAdmin) return deny();
        if (!PLAN_OK.includes(body.plan)) return bad();
        const n = Math.max(1, Math.min(50, parseInt(body.count, 10) || 1));
        const now = new Date().toISOString();
        const codes = [];
        const writes = [];
        for (let i = 0; i < n; i++) {
          const c = newCode();
          codes.push(c);
          writes.push({
            update: {
              name: G.docName("vouchers/" + hashCode(c)),
              fields: G.toFields({ plan: body.plan, used: false, createdAt: now, createdBy: user.uid }),
            },
            currentDocument: { exists: false },
          });
        }
        await G.commit(writes);
        return send(res, 200, { ok: true, codes });
      }

      case "list": {
        if (!isAdmin) return deny();
        const items = [];
        let token = "";
        for (let i = 0; i < 5; i++) {
          const page = await G.listDocs("vouchers", 300, token);
          page.docs.forEach((d) => items.push({
            id: d.id,
            plan: d.fields.plan || "",
            used: d.fields.used === true,
            usedBy: d.fields.usedBy || "",
            usedAt: d.fields.usedAt || "",
            createdAt: d.fields.createdAt || "",
          }));
          token = page.next || "";
          if (!token) break;
        }
        items.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
        return send(res, 200, { ok: true, items });
      }

      case "revoke": {
        if (!isAdmin) return deny();
        const id = String(body.id || "");
        if (!/^[a-f0-9]{64}$/.test(id)) return invalid();
        const v = await G.getDoc("vouchers/" + id);
        if (!v) return invalid();
        if (v.fields.used === true) return send(res, 200, { ok: false, reason: "used" });
        await G.commit([{ delete: G.docName("vouchers/" + id), currentDocument: { updateTime: v.updateTime } }]);
        return send(res, 200, { ok: true });
      }

      case "users": {
        if (!isAdmin) return deny();
        const page = await G.listDocs("users", 300);
        const items = await Promise.all(page.docs.map(async (d) => {
          const lic = await currentLicense(d.id);
          return {
            uid: d.id,
            email: String(d.fields.email || ""),
            exp: lic.exp > 0 ? lic.exp : 0,
            lifetime: lic.exp >= LIFETIME,
          };
        }));
        return send(res, 200, { ok: true, items, more: !!page.next });
      }

      case "grant": {
        if (!isAdmin) return deny();
        if (!validUid(body.uid) || !PLAN_OK.includes(body.plan)) return bad();
        const cur = await currentLicense(body.uid);
        const exp = addAccess(cur.exp, body.plan);
        await writeLicense(body.uid, cur, { exp, plan: higherPlan(cur.fields.plan, body.plan), source: "admin" });
        return send(res, 200, { ok: true, exp });
      }

      case "revoke_access": {
        if (!isAdmin) return deny();
        if (!validUid(body.uid)) return bad();
        const cur = await currentLicense(body.uid);
        await writeLicense(body.uid, cur, { exp: 0, plan: "", source: "admin-revoked" });
        return send(res, 200, { ok: true });
      }

      default:
        return bad();
    }
  } catch (e) {
    const msg = String((e && e.message) || "");
    if (msg.includes("FAILED_PRECONDITION")) return send(res, 200, { ok: false, reason: "used" });
    console.error(e);
    return send(res, 500, { ok: false, reason: "other" });
  }
};
