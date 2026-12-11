/**
 * Server-only rendering of a proposal plan (lib/proposal-plan.ts) to a static SVG with the
 * vendored Archify renderer (vendor/archify, pinned copy of github.com/tt-a1i/archify,
 * Apache-2.0; see vendor/archify/VENDORED.md).
 *
 * Archify works on files and starts a short-lived Node process per render (about 0.3 s), so
 * results are cached in memory by a hash of the workflow JSON. The SVG it bakes has no
 * scripts; we only swap its monospace font for a system sans-serif to match DealPilot.
 */

import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { PlanWorkflow } from "@/lib/proposal-plan";

const ARCHIFY_EXPORT = path.join(process.cwd(), "vendor", "archify", "renderers", "shared", "svg-export.mjs");

/** Font stack used in place of Archify's JetBrains Mono. System fonts only: an SVG shown in an
 * <img> cannot load web fonts from the page. */
export const PLAN_FONT_STACK = "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

const CACHE_LIMIT = 200;
const cache = new Map<string, string>();

type ExportFn = (opts: {
  type: string;
  input: string;
  output: string;
  theme: "light" | "dark";
  env: Record<string, string>;
}) => Promise<{ outputs: { path: string }[] }>;

let exportFn: ExportFn | null = null;

async function loadExporter(): Promise<ExportFn> {
  if (exportFn) return exportFn;
  // webpackIgnore: load the vendored ESM at runtime instead of bundling it.
  const mod = await import(/* webpackIgnore: true */ pathToFileURL(ARCHIFY_EXPORT).href);
  exportFn = mod.exportSvgArtifacts as ExportFn;
  return exportFn;
}

/**
 * Drops the JetBrains Mono font Archify embeds (its licence comment and @font-face rules,
 * about 90 KB) and replaces every font-family that names it with PLAN_FONT_STACK.
 */
export function restyleSvg(svg: string): string {
  return svg
    .replace(/\/\*\s*JetBrains Mono[\s\S]*?\*\//g, "")
    .replace(/@font-face\s*\{[^}]*\}/g, "")
    .replace(/'JetBrains Mono'[^;"}]*?monospace/g, PLAN_FONT_STACK)
    .replace(/'JetBrains Mono'/g, PLAN_FONT_STACK);
}

/** Stable cache key for a workflow. */
export function planCacheKey(workflow: PlanWorkflow): string {
  return createHash("sha256").update(JSON.stringify(workflow)).digest("hex");
}

/** Thrown when Archify rejects the workflow or the render fails. */
export class PlanRenderError extends Error {}

/**
 * Renders `workflow` to a light-theme SVG string. Cached; throws PlanRenderError on failure.
 */
export async function renderPlanSvg(workflow: PlanWorkflow): Promise<string> {
  const key = planCacheKey(workflow);
  const hit = cache.get(key);
  if (hit) return hit;

  const exportSvg = await loadExporter();
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "dp-plan-"));
  try {
    const input = path.join(dir, "plan.workflow.json");
    const output = path.join(dir, "plan.svg");
    await fs.writeFile(input, JSON.stringify(workflow), "utf8");
    try {
      await exportSvg({ type: "workflow", input, output, theme: "light", env: {} });
    } catch (err) {
      // Archify's SvgExportError carries the real reasons in `diagnostics`.
      const diagnostics = (err as { diagnostics?: { code?: string; message?: string }[] })?.diagnostics ?? [];
      const detail = diagnostics.map(d => `${d.code ?? "error"}: ${d.message ?? ""}`).join("; ");
      const base = err instanceof Error ? err.message : "Archify render failed";
      throw new PlanRenderError(detail ? `${base} ${detail}` : base);
    }
    const svg = restyleSvg(await fs.readFile(output, "utf8"));
    if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value as string);
    cache.set(key, svg);
    return svg;
  } finally {
    await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
