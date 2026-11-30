import { createHash, randomUUID } from "node:crypto";

// Firestore verifies the Firebase ID token and enforces the project's admins/{uid} rule.
export default async function authorizeUpload(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).end();
  const token = /^Bearer ([\w.-]+)$/.exec(req.headers.authorization || "")?.[1];
  if (!token) return res.status(401).json({ error: "Sign in to upload artwork." });
  const { FIREBASE_PROJECT_ID: project, FIREBASE_API_KEY: key, CLOUDINARY_URL: credentials } = process.env;
  if (!project || !key || !credentials) return res.status(503).json({ error: "Studio uploads still need configuration." });
  try {
    const lookup = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + encodeURIComponent(key), {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken: token })
    });
    if (!lookup.ok) return res.status(lookup.status === 400 ? 401 : 503).json({ error: "Could not verify your sign-in." });
    const uid = (await lookup.json()).users?.[0]?.localId;
    if (!uid) return res.status(401).json({ error: "Sign in again." });
    const admin = await fetch("https://firestore.googleapis.com/v1/projects/" + encodeURIComponent(project) +
      "/databases/(default)/documents/admins/" + encodeURIComponent(uid), { headers: { Authorization: "Bearer " + token } });
    if (!admin.ok) return res.status([403,404].includes(admin.status) ? 403 : 503).json({ error: "Studio access could not be confirmed." });
    const url = new URL(credentials);
    const params = {
      allowed_formats: "jpg,png,webp", overwrite: "false", public_id: "wurld/artworks/" + randomUUID(),
      timestamp: String(Math.floor(Date.now() / 1000)), transformation: "c_limit,h_2048,w_2048"
    };
    const signed = Object.keys(params).sort().map(k => k + "=" + params[k]).join("&");
    const signature = createHash("sha256").update(signed + decodeURIComponent(url.password)).digest("hex");
    return res.status(200).json({ cloud: url.hostname, params: { ...params, signature, api_key: decodeURIComponent(url.username) } });
  } catch {
    return res.status(503).json({ error: "Upload authorization is temporarily unavailable." });
  }
}
