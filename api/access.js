/*
  FormaLab — pristup: Probezeitraum i Lizenz vodi SERVER.
  POST /api/access, header: Authorization: Bearer <Firebase ID token>
    {action:"status", trialStart?}  -> {ok, trialStart, trialEnd, paidUntil}
    {action:"purge"}                -> briše interne podatke korisnika (pri brisanju naloga)
  Početak probe se čuva u users/{uid}/private/trial i piše ga samo server.
  Lokalni datum se uzima samo ako je raniji od sadašnjeg (nikad se ne može produžiti unaprijed).
*/
const G = require("../lib/gcp");

const DAY = 864e5;
const TRIAL_DAYS = 10;

function send(res, status, body) {
  res.setHeader("Cache-Control", "no-store");
  return res.status(status).json(body);
}

function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  try { return JSON.parse(req.body || "{}"); } catch (e) { return null; }
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { ok: false });
  const body = readBody(req);
  if (!body) return send(res, 400, { ok: false });

  let user;
  try {
    user = await G.verifyIdToken((req.headers.authorization || "").replace(/^Bearer\s+/i, ""));
  } catch (e) {
    return send(res, 401, { ok: false, reason: "login" });
  }

  try {
    if (body.action === "status") {
      const tPath = `users/${user.uid}/private/trial`;
      let trial = await G.getDoc(tPath);
      if (!trial) {
        const now = Date.now();
        const cs = Date.parse(body.trialStart || "");
        const start = Number.isFinite(cs) && cs < now ? cs : now;
        try {
          await G.commit([{
            update: {
              name: G.docName(tPath),
              fields: G.toFields({ start: new Date(start).toISOString(), createdAt: new Date().toISOString() }),
            },
            currentDocument: { exists: false },
          }]);
        } catch (e) {
          // već kreiran u međuvremenu, čitamo ga ispod
        }
        trial = await G.getDoc(tPath);
      }
      const lic = await G.getDoc(`users/${user.uid}/private/license`);
      const trialStart = trial ? (Date.parse(trial.fields.start) || Date.now()) : Date.now();
      const paidUntil = lic ? Number(lic.fields.exp) || 0 : 0;
      const paidPlan = lic ? String(lic.fields.plan || "") : "";
      return send(res, 200, { ok: true, trialStart, trialEnd: trialStart + TRIAL_DAYS * DAY, paidUntil, paidPlan });
    }

    if (body.action === "purge") {
      const page = await G.listDocs(`users/${user.uid}/private`, 300);
      if (page.docs.length) {
        await G.commit(page.docs.map((d) => ({ delete: G.docName(`users/${user.uid}/private/${d.id}`) })));
      }
      return send(res, 200, { ok: true });
    }

    return send(res, 400, { ok: false });
  } catch (e) {
    console.error(e);
    return send(res, 500, { ok: false });
  }
};
