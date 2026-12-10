import { neon } from "@neondatabase/serverless";
import { randomUUID } from "node:crypto";
import { getSession, sameOrigin } from "../lib/session.js";

const fields = ["id","origin","projectNo","status","completionDate","pi","km","se","set","circuit","material","service","ucTotal","generator","genUC","genHours","bigjumper","bigUC","bigHours","gains"];
const numeric = new Set(["km","material","service","ucTotal","genUC","genHours","bigUC","bigHours"]);

function normalizeProject(input) {
  const p = {};
  for (const key of fields) p[key] = input?.[key] ?? (numeric.has(key) ? 0 : "");
  p.id = String(p.id || randomUUID());
  p.projectNo = String(p.projectNo || "").trim();
  p.origin = String(p.origin || "Não informado");
  p.status = ["Planejado","Em andamento","Concluído"].includes(p.status) ? p.status : "Planejado";
  for (const key of numeric) p[key] = Number(p[key] || 0);
  p.completionDate = p.completionDate || null;
  return p;
}

export default async function handler(req, res) {
  const session = getSession(req);
  if (!session) return res.status(401).json({ error: "Faça login para acessar o acompanhamento." });
  if (req.method === "GET") {
    try {
      const sql = neon(process.env.DATABASE_URL);
      const [projects, annual, monthly] = await Promise.all([
        sql`SELECT id, origin, project_no AS "projectNo", status, completion_date AS "completionDate", pi, km, se, "set", circuit, material, service, uc_total AS "ucTotal", generator, gen_uc AS "genUC", gen_hours AS "genHours", bigjumper, big_uc AS "bigUC", big_hours AS "bigHours", gains FROM projects ORDER BY created_at`,
        sql`SELECT year, target_km AS "targetKm" FROM annual_goals`,
        sql`SELECT year, month, target_km AS "targetKm", goal_mode AS "goalMode" FROM monthly_goals`
      ]);
      const annualGoals = Object.fromEntries(annual.map(x => [x.year, Number(x.targetKm)]));
      const monthlyGoals = {};
      const metaModes = {};
      for (const row of monthly) {
        (monthlyGoals[row.year] ||= Array(12).fill(0))[row.month - 1] = Number(row.targetKm);
        metaModes[row.year] = row.goalMode;
      }
      return res.status(200).json({ ok: true, role: session.role, projects, annualGoals, monthlyGoals, metaModes });
    } catch (error) {
      console.error("Data read failed:", error?.message || error);
      return res.status(503).json({ error: "Não foi possível carregar os dados compartilhados." });
    }
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Método não permitido." });
  }
  if (!sameOrigin(req)) return res.status(403).json({ error: "Origem não autorizada." });
  if (session.role !== "admin") return res.status(403).json({ error: "Acesso somente para administrador." });
  try {
    const sql = neon(process.env.DATABASE_URL);
    const body = req.body || {};
    if (body.action === "delete") {
      const projectNo = String(body.projectNo || "").trim();
      if (!projectNo) return res.status(400).json({ error: "Número do projeto obrigatório." });
      await sql`DELETE FROM projects WHERE project_no = ${projectNo}`;
    } else {
      const projects = Array.isArray(body.projects) ? body.projects.map(normalizeProject).filter(p => p.projectNo) : [];
      if (projects.length) {
        const payload = JSON.stringify(projects);
        await sql`
          INSERT INTO projects (id, origin, project_no, status, completion_date, pi, km, se, "set", circuit, material, service, uc_total, generator, gen_uc, gen_hours, bigjumper, big_uc, big_hours, gains)
          SELECT p.id, p.origin, p."projectNo", p.status, NULLIF(p."completionDate",'')::date, p.pi, p.km, p.se, p."set", p.circuit, p.material, p.service, p."ucTotal", p.generator, p."genUC", p."genHours", p.bigjumper, p."bigUC", p."bigHours", p.gains
          FROM jsonb_to_recordset(${payload}::jsonb) AS p(
            id text, origin text, "projectNo" text, status text, "completionDate" text, pi text, km numeric, se text, "set" text, circuit text, material numeric, service numeric, "ucTotal" integer, generator text, "genUC" integer, "genHours" numeric, bigjumper text, "bigUC" integer, "bigHours" numeric, gains text
          )
          ON CONFLICT (project_no) DO UPDATE SET
            id=EXCLUDED.id, origin=EXCLUDED.origin, status=EXCLUDED.status, completion_date=EXCLUDED.completion_date,
            pi=EXCLUDED.pi, km=EXCLUDED.km, se=EXCLUDED.se, "set"=EXCLUDED."set", circuit=EXCLUDED.circuit,
            material=EXCLUDED.material, service=EXCLUDED.service, uc_total=EXCLUDED.uc_total, generator=EXCLUDED.generator,
            gen_uc=EXCLUDED.gen_uc, gen_hours=EXCLUDED.gen_hours, bigjumper=EXCLUDED.bigjumper,
            big_uc=EXCLUDED.big_uc, big_hours=EXCLUDED.big_hours, gains=EXCLUDED.gains, updated_at=NOW()
        `;
      }
      for (const [year, target] of Object.entries(body.annualGoals || {})) {
        await sql`INSERT INTO annual_goals (year, target_km) VALUES (${Number(year)}, ${Number(target) || 0}) ON CONFLICT (year) DO UPDATE SET target_km=EXCLUDED.target_km, updated_at=NOW()`;
      }
      for (const [year, months] of Object.entries(body.monthlyGoals || {})) {
        for (let i = 0; i < 12; i++) {
          const goal = Number(months?.[i] || 0);
          const mode = body.metaModes?.[year] === "fixed" ? "fixed" : "individual";
          await sql`INSERT INTO monthly_goals (year, month, target_km, goal_mode) VALUES (${Number(year)}, ${i + 1}, ${goal}, ${mode}) ON CONFLICT (year, month) DO UPDATE SET target_km=EXCLUDED.target_km, goal_mode=EXCLUDED.goal_mode, updated_at=NOW()`;
        }
      }
    }
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error("Data save failed:", error?.message || error);
    return res.status(503).json({ error: "Não foi possível salvar no banco compartilhado." });
  }
}
