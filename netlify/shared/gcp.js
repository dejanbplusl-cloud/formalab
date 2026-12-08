/*
  FormaLab — zajednička pomoćna funkcija za Netlify funkcije.
  - verifyIdToken: provjerava Firebase ID token (ko je korisnik)
  - getDoc / listDocs / commit: čita i piše u Firestore preko REST API-ja, kao servisni nalog
  Env varijable: GOOGLE_SERVICE_ACCOUNT_JSON (cijeli JSON ključ), opcionalno FIREBASE_PROJECT_ID, FIREBASE_API_KEY
*/
const crypto = require("crypto");

const PROJECT = process.env.FIREBASE_PROJECT_ID || "formalab-ee707";
const API_KEY = process.env.FIREBASE_API_KEY || "AIzaSyAWWfuWLtgh_lrOlsmxhYves1grc5f8vlw";
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)`;

let cached = { token: null, exp: 0 };

async function accessToken() {
  if (cached.token && Date.now() < cached.exp - 60000) return cached.token;
  const sa = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON || "{}");
  if (!sa.client_email || !sa.private_key) throw new Error("service account missing");
  const now = Math.floor(Date.now() / 1000);
  const head = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const claim = Buffer.from(JSON.stringify({
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/datastore",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  })).toString("base64url");
  const sig = crypto.createSign("RSA-SHA256").update(`${head}.${claim}`).sign(sa.private_key).toString("base64url");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${head}.${claim}.${sig}`,
    }),
  });
  if (!r.ok) throw new Error("token " + r.status);
  const j = await r.json();
  cached = { token: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return cached.token;
}

async function verifyIdToken(idToken) {
  if (!idToken) throw new Error("no token");
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${API_KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken }),
  });
  if (!r.ok) throw new Error("invalid token");
  const u = ((await r.json()).users || [])[0];
  if (!u) throw new Error("no user");
  return { uid: u.localId, email: u.email || "" };
}

const docName = (p) => `projects/${PROJECT}/databases/(default)/documents/${p}`;

function toValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === "string") return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toValue) } };
  return { mapValue: { fields: toFields(v) } };
}
function toFields(o) {
  const f = {};
  Object.keys(o).forEach((k) => { if (o[k] !== undefined) f[k] = toValue(o[k]); });
  return f;
}
function fromValue(v) {
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("nullValue" in v) return null;
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(fromValue);
  if ("mapValue" in v) return fromFields(v.mapValue.fields || {});
  return null;
}
function fromFields(f) {
  const o = {};
  Object.keys(f || {}).forEach((k) => { o[k] = fromValue(f[k]); });
  return o;
}

async function req(method, url, body) {
  const r = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 404) return null;
  if (!r.ok) {
    const txt = await r.text();
    throw new Error(`${r.status} ${txt.slice(0, 300)}`);
  }
  return r.json();
}

async function getDoc(path) {
  const d = await req("GET", `https://firestore.googleapis.com/v1/${docName(path)}`);
  if (!d) return null;
  return { fields: fromFields(d.fields), updateTime: d.updateTime };
}

/* Čita jednu stranicu dokumenata iz kolekcije (admin pregled) */
async function listDocs(path, pageSize = 100, pageToken = "") {
  let url = `https://firestore.googleapis.com/v1/${docName(path)}?pageSize=${pageSize}`;
  if (pageToken) url += `&pageToken=${encodeURIComponent(pageToken)}`;
  const d = await req("GET", url);
  if (!d) return { docs: [], next: null };
  return {
    docs: (d.documents || []).map((x) => ({
      id: x.name.split("/").pop(),
      fields: fromFields(x.fields || {}),
      updateTime: x.updateTime,
    })),
    next: d.nextPageToken || null,
  };
}

async function commit(writes) {
  return req("POST", `${BASE}/documents:commit`, { writes });
}

module.exports = { verifyIdToken, getDoc, listDocs, commit, docName, toFields, fromFields };
