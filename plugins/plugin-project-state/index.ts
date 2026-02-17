import fs from "node:fs/promises";
import path from "node:path";
import type { OpenClawPluginApi } from "openclaw/plugin-sdk";
import { emptyPluginConfigSchema } from "openclaw/plugin-sdk";

// ──────────────────────────────────────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────────────────────────────────────

interface ProjectState {
  name: string;
  repo?: string;
  workspacePath: string;
  stack?: {
    frontend?: string;
    backend?: string;
    payments?: string;
    deploy?: Record<string, string>;
    tests?: string;
    i18n?: string[];
  };
  conventions?: Record<string, string>;
  default?: boolean;
  archived?: boolean;
  lastSession?: {
    id: string;
    date: string;
    result: "success" | "error" | "timeout";
    summary?: string;
    checkpointBranch?: string;
    workBranch?: string;
  } | null;
  openIssues?: string[];
  techDebt?: string[];
}

type PluginConfig = {
  workspacesDir?: string;
};

// ──────────────────────────────────────────────────────────────────────────────
// Helpers
// ──────────────────────────────────────────────────────────────────────────────

function getWorkspacesDir(pluginConfig: PluginConfig): string {
  return pluginConfig.workspacesDir ?? "/workspaces";
}

async function readProjectState(projectPath: string): Promise<ProjectState | null> {
  const stateFile = path.join(projectPath, "project-state.json");
  try {
    const raw = await fs.readFile(stateFile, "utf-8");
    return JSON.parse(raw) as ProjectState;
  } catch {
    return null;
  }
}

async function writeProjectState(projectPath: string, state: ProjectState): Promise<void> {
  const stateFile = path.join(projectPath, "project-state.json");
  await fs.mkdir(projectPath, { recursive: true });
  await fs.writeFile(stateFile, JSON.stringify(state, null, 2), "utf-8");
}

async function listProjects(workspacesDir: string): Promise<ProjectState[]> {
  const projects: ProjectState[] = [];
  let entries: string[];
  try {
    entries = await fs.readdir(workspacesDir);
  } catch {
    return [];
  }
  for (const entry of entries) {
    const projectPath = path.join(workspacesDir, entry);
    try {
      const stat = await fs.stat(projectPath);
      if (!stat.isDirectory()) continue;
      const state = await readProjectState(projectPath);
      if (state) {
        projects.push(state);
      }
    } catch {
      // skip
    }
  }
  return projects;
}

// ──────────────────────────────────────────────────────────────────────────────
// Plugin
// ──────────────────────────────────────────────────────────────────────────────

const plugin = {
  id: "project-state",
  name: "Project State Manager",
  description: "CRUD project-state.json — liste, lit et écrit l'état des projets",
  configSchema: emptyPluginConfigSchema(),

  register(api: OpenClawPluginApi) {
    const pluginConfig = (api.pluginConfig ?? {}) as PluginConfig;

    // ── Tool: project_state_list ─────────────────────────────────────────────
    api.registerTool(
      () => ({
        name: "project_state_list",
        label: "List Projects",
        description:
          "Liste tous les projets disponibles dans /workspaces/ avec leur état (stack, dernière session, défaut).",
        parameters: {
          type: "object" as const,
          properties: {},
          required: [],
        },
        async execute(_id: string, _params: Record<string, unknown>) {
          const workspacesDir = getWorkspacesDir(pluginConfig);
          const projects = await listProjects(workspacesDir);

          if (projects.length === 0) {
            return {
              content: [
                {
                  type: "text",
                  text: `Aucun projet trouvé dans ${workspacesDir}. Utiliser /project import <url> pour importer un projet.`,
                },
              ],
              details: { status: "completed" },
            };
          }

          const summary = projects.map((p) => ({
            name: p.name,
            workspacePath: p.workspacePath,
            default: p.default ?? false,
            archived: p.archived ?? false,
            stack: p.stack,
            lastSession: p.lastSession,
            openIssues: p.openIssues?.length ?? 0,
          }));

          return {
            content: [{ type: "text", text: JSON.stringify(summary, null, 2) }],
            details: { status: "completed" },
          };
        },
      }),
      { names: ["project_state_list"] },
    );

    // ── Tool: project_state_read ─────────────────────────────────────────────
    api.registerTool(
      () => ({
        name: "project_state_read",
        label: "Read Project State",
        description:
          "Lit le project-state.json d'un projet donné. Retourne null si le projet n'existe pas.",
        parameters: {
          type: "object" as const,
          properties: {
            projectName: {
              type: "string",
              description: "Nom du projet (dossier dans /workspaces/)",
            },
          },
          required: ["projectName"],
        },
        async execute(_id: string, params: Record<string, unknown>) {
          const projectName = params.projectName as string;
          const workspacesDir = getWorkspacesDir(pluginConfig);
          const projectPath = path.join(workspacesDir, projectName);
          const state = await readProjectState(projectPath);

          if (!state) {
            return {
              content: [
                {
                  type: "text",
                  text: `Projet "${projectName}" introuvable dans ${workspacesDir}.`,
                },
              ],
              details: { status: "completed" },
            };
          }

          return {
            content: [{ type: "text", text: JSON.stringify(state, null, 2) }],
            details: { status: "completed" },
          };
        },
      }),
      { names: ["project_state_read"] },
    );

    // ── Tool: project_state_write ────────────────────────────────────────────
    api.registerTool(
      () => ({
        name: "project_state_write",
        label: "Write Project State",
        description:
          "Écrit ou met à jour le project-state.json d'un projet. Merge avec l'état existant (patch partiel supporté).",
        parameters: {
          type: "object" as const,
          properties: {
            projectName: {
              type: "string",
              description: "Nom du projet",
            },
            state: {
              type: "object",
              description: "Données à écrire ou merger dans project-state.json",
            },
            merge: {
              type: "boolean",
              description: "Si true (défaut), merger avec l'existant. Si false, remplacer entièrement.",
            },
          },
          required: ["projectName", "state"],
        },
        async execute(_id: string, params: Record<string, unknown>) {
          const projectName = params.projectName as string;
          const newData = params.state as Partial<ProjectState>;
          const shouldMerge = params.merge !== false; // défaut: true

          const workspacesDir = getWorkspacesDir(pluginConfig);
          const projectPath = path.join(workspacesDir, projectName);

          let finalState: ProjectState;

          if (shouldMerge) {
            const existing = await readProjectState(projectPath);
            finalState = {
              ...(existing ?? { name: projectName, workspacePath: projectPath }),
              ...newData,
              name: projectName,
              workspacePath: projectPath,
            };
          } else {
            finalState = {
              name: projectName,
              workspacePath: projectPath,
              ...newData,
            };
          }

          await writeProjectState(projectPath, finalState);

          return {
            content: [
              {
                type: "text",
                text: `✅ project-state.json mis à jour pour "${projectName}".`,
              },
            ],
            details: { status: "completed" },
          };
        },
      }),
      { names: ["project_state_write"] },
    );
  },
};

export default plugin;
