import { passwordRole, setSession, sameOrigin } from "../lib/session.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Método não permitido." });
  }
  if (!sameOrigin(req)) return res.status(403).json({ error: "Origem não autorizada." });
  if (!process.env.APP_SESSION_SECRET || !process.env.APP_ADMIN_PASSWORD) {
    return res.status(503).json({ error: "Acesso ainda não configurado no Vercel." });
  }
  const role = passwordRole(req.body?.password);
  if (!role) return res.status(401).json({ error: "Senha incorreta." });
  setSession(res, role);
  return res.status(200).json({ ok: true, role });
}
