import { clearSession, sameOrigin } from "../lib/session.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Método não permitido." });
  }
  if (!sameOrigin(req)) return res.status(403).json({ error: "Origem não autorizada." });
  clearSession(res);
  return res.status(200).json({ ok: true });
}
