import path from "node:path";
import Database from "better-sqlite3";
import type { OpenClawPluginApi } from "openclaw/plugin-sdk";
import { emptyPluginConfigSchema } from "openclaw/plugin-sdk";

// ──────────────────────────────────────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────────────────────────────────────

interface Pricing {
  "haiku-input": number;
  "haiku-output": number;
  "sonnet-input": number;
  "sonnet-output": number;
  "opus-input": number;
  "opus-output": number;
}

// Tarifs Anthropic en $ par million de tokens (Février 2026)
const DEFAULT_PRICING: Pricing = {
  "haiku-input": 0.8,
  "haiku-output": 4.0,
  "sonnet-input": 3.0,
  "sonnet-output": 15.0,
  "opus-input": 15.0,
  "opus-output": 75.0,
};

interface PluginConfig {
  alertThreshold?: number;
  dbPath?: string;
  pricing?: Partial<Pricing>;
}

interface SessionRecord {
  id: number;
  session_id: string;
  project: string;
  model: string;
  input_tokens: number;
  output_tokens: number;
  cost_usd: number;
  date: string;
  created_at: string;
}

// ──────────────────────────────────────────────────────────────────────────────
// DB helpers
// ──────────────────────────────────────────────────────────────────────────────

function openDb(dbPath: string): Database.Database {
  const dir = path.dirname(dbPath);
  // ensure directory exists (best effort)
  try {
    const fs = require("node:fs");
    fs.mkdirSync(dir, { recursive: true });
  } catch {
    // ignore
  }

  const db = new Database(dbPath);
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id  TEXT NOT NULL,
      project     TEXT NOT NULL DEFAULT 'unknown',
      model       TEXT NOT NULL DEFAULT 'unknown',
      input_tokens  INTEGER NOT NULL DEFAULT 0,
      output_tokens INTEGER NOT NULL DEFAULT 0,
      cost_usd    REAL NOT NULL DEFAULT 0,
      date        TEXT NOT NULL,
      created_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_date ON sessions(date);
    CREATE INDEX IF NOT EXISTS idx_project ON sessions(project);
  `);
  return db;
}

function modelTier(model: string): "haiku" | "sonnet" | "opus" {
  const m = model.toLowerCase();
  if (m.includes("haiku")) return "haiku";
  if (m.includes("opus")) return "opus";
  return "sonnet";
}

function calcCost(
  inputTokens: number,
  outputTokens: number,
  model: string,
  pricing: Pricing,
): number {
  const tier = modelTier(model);
  const inputPrice = pricing[`${tier}-input`] / 1_000_000;
  const outputPrice = pricing[`${tier}-output`] / 1_000_000;
  return inputTokens * inputPrice + outputTokens * outputPrice;
}

function formatCost(usd: number): string {
  return `$${usd.toFixed(4)}`;
}

// ──────────────────────────────────────────────────────────────────────────────
// Plugin
// ──────────────────────────────────────────────────────────────────────────────

const plugin = {
  id: "cost-tracker",
  name: "Cost Tracker",
  description: "Suivi des coûts API par projet avec alertes",
  configSchema: emptyPluginConfigSchema(),

  register(api: OpenClawPluginApi) {
    const pluginConfig = (api.pluginConfig ?? {}) as PluginConfig;
    const dbPath = pluginConfig.dbPath ?? "/home/openclaw/metrics/costs.db";
    const alertThreshold = pluginConfig.alertThreshold ?? 10;
    const pricing: Pricing = { ...DEFAULT_PRICING, ...(pluginConfig.pricing ?? {}) };

    let db: Database.Database | null = null;

    function getDb(): Database.Database {
      if (!db) db = openDb(dbPath);
      return db;
    }

    // ── Hook: after-agent-run — enregistrer les tokens de chaque session ──────
    api.registerHook(
      "after-agent-run",
      async (ctx) => {
        try {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const session = ctx as any;
          const inputTokens: number = session?.inputTokens ?? 0;
          const outputTokens: number = session?.outputTokens ?? 0;
          if (inputTokens === 0 && outputTokens === 0) return;

          const sessionId: string = session?.sessionId ?? session?.sessionKey ?? "unknown";
          const model: string = session?.model ?? "sonnet";
          const project: string = session?.project ?? "unknown";
          const date = new Date().toISOString().slice(0, 10);
          const cost = calcCost(inputTokens, outputTokens, model, pricing);

          const db = getDb();
          db.prepare(
            `INSERT INTO sessions (session_id, project, model, input_tokens, output_tokens, cost_usd, date)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
          ).run(sessionId, project, model, inputTokens, outputTokens, cost, date);

          // Vérifier le seuil d'alerte (cumulatif du jour)
          const todayTotal = db
            .prepare(`SELECT COALESCE(SUM(cost_usd), 0) as total FROM sessions WHERE date = ?`)
            .get(date) as { total: number };

          if (todayTotal.total >= alertThreshold) {
            // L'alerte sera visible dans les logs — l'agent peut la détecter
            console.warn(
              `[cost-tracker] ⚠️ Seuil d'alerte dépassé aujourd'hui : ${formatCost(todayTotal.total)} >= ${formatCost(alertThreshold)}`,
            );
          }
        } catch (err) {
          console.error("[cost-tracker] Erreur enregistrement session:", err);
        }
      },
    );

    // ── Tool: costs_today ────────────────────────────────────────────────────
    api.registerTool(
      () => ({
        name: "costs_today",
        label: "Costs Today",
        description: "Coûts API du jour en cours, par projet.",
        parameters: {
          type: "object" as const,
          properties: {},
          required: [],
        },
        async execute(_id: string, _params: Record<string, unknown>) {
          const db = getDb();
          const date = new Date().toISOString().slice(0, 10);

          const rows = db
            .prepare(
              `SELECT project, SUM(input_tokens) as input, SUM(output_tokens) as output,
               SUM(cost_usd) as cost, COUNT(*) as sessions
               FROM sessions WHERE date = ? GROUP BY project ORDER BY cost DESC`,
            )
            .all(date) as Array<{
            project: string;
            input: number;
            output: number;
            cost: number;
            sessions: number;
          }>;

          const total = rows.reduce((s, r) => s + r.cost, 0);

          const lines = [
            `💰 Coûts du ${date} — Total : ${formatCost(total)}`,
            "",
            ...rows.map(
              (r) =>
                `  ${r.project.padEnd(15)} ${formatCost(r.cost).padStart(8)}  (${r.sessions} sessions · ${r.input + r.output} tokens)`,
            ),
          ];

          return {
            content: [{ type: "text", text: lines.join("\n") || "Aucune session aujourd'hui." }],
            details: { status: "completed" },
          };
        },
      }),
      { names: ["costs_today"] },
    );

    // ── Tool: costs_month ────────────────────────────────────────────────────
    api.registerTool(
      () => ({
        name: "costs_month",
        label: "Costs This Month",
        description: "Coûts API du mois en cours, par projet.",
        parameters: {
          type: "object" as const,
          properties: {
            month: {
              type: "string",
              description: "Mois au format YYYY-MM (défaut: mois en cours)",
            },
          },
          required: [],
        },
        async execute(_id: string, params: Record<string, unknown>) {
          const db = getDb();
          const month =
            typeof params.month === "string"
              ? params.month
              : new Date().toISOString().slice(0, 7);

          const rows = db
            .prepare(
              `SELECT project, SUM(input_tokens) as input, SUM(output_tokens) as output,
               SUM(cost_usd) as cost, COUNT(*) as sessions
               FROM sessions WHERE date LIKE ? GROUP BY project ORDER BY cost DESC`,
            )
            .all(`${month}%`) as Array<{
            project: string;
            input: number;
            output: number;
            cost: number;
            sessions: number;
          }>;

          const total = rows.reduce((s, r) => s + r.cost, 0);

          const lines = [
            `💰 Coûts de ${month} — Total : ${formatCost(total)}`,
            "",
            ...rows.map(
              (r) =>
                `  ${r.project.padEnd(15)} ${formatCost(r.cost).padStart(8)}  (${r.sessions} sessions)`,
            ),
          ];

          return {
            content: [{ type: "text", text: lines.join("\n") || "Aucune session ce mois." }],
            details: { status: "completed" },
          };
        },
      }),
      { names: ["costs_month"] },
    );

    // ── Tool: costs_project ──────────────────────────────────────────────────
    api.registerTool(
      () => ({
        name: "costs_project",
        label: "Costs by Project",
        description: "Historique des coûts pour un projet spécifique.",
        parameters: {
          type: "object" as const,
          properties: {
            projectName: { type: "string", description: "Nom du projet" },
            days: { type: "number", description: "Nombre de jours (défaut: 30)" },
          },
          required: ["projectName"],
        },
        async execute(_id: string, params: Record<string, unknown>) {
          const db = getDb();
          const project = params.projectName as string;
          const days = typeof params.days === "number" ? params.days : 30;

          const rows = db
            .prepare(
              `SELECT date, SUM(input_tokens) as input, SUM(output_tokens) as output,
               SUM(cost_usd) as cost, COUNT(*) as sessions
               FROM sessions
               WHERE project = ? AND date >= date('now', ?)
               GROUP BY date ORDER BY date DESC`,
            )
            .all(project, `-${days} days`) as SessionRecord[];

          const total = (rows as unknown as Array<{ cost: number }>).reduce(
            (s, r) => s + r.cost,
            0,
          );

          const lines = [
            `💰 ${project} — ${days} derniers jours — Total : ${formatCost(total)}`,
            "",
            ...(rows as unknown as Array<{
              date: string;
              sessions: number;
              input: number;
              output: number;
              cost: number;
            }>).map(
              (r) =>
                `  ${r.date}  ${formatCost(r.cost).padStart(8)}  (${r.sessions} sessions)`,
            ),
          ];

          return {
            content: [
              {
                type: "text",
                text: lines.join("\n") || `Aucune session pour "${project}" sur ${days} jours.`,
              },
            ],
            details: { status: "completed" },
          };
        },
      }),
      { names: ["costs_project"] },
    );
  },
};

export default plugin;
