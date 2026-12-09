import { neon } from "@neondatabase/serverless";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ ok: false, error: "Método não permitido." });
  }

  if (!process.env.DATABASE_URL) {
    return res.status(503).json({
      ok: false,
      database: "not_configured",
      message: "A variável DATABASE_URL não está disponível neste ambiente."
    });
  }

  try {
    const sql = neon(process.env.DATABASE_URL);
    const rows = await sql`SELECT 1 AS connected, NOW() AS checked_at`;

    return res.status(200).json({
      ok: true,
      database: rows[0]?.connected === 1 ? "connected" : "unknown",
      checkedAt: rows[0]?.checked_at ?? null
    });
  } catch (error) {
    // Do not return connection strings, credentials, or raw database errors.
    console.error("Neon health check failed:", error?.message ?? "unknown error");
    return res.status(503).json({
      ok: false,
      database: "unavailable",
      message: "Não foi possível confirmar a conexão com o banco."
    });
  }
}
