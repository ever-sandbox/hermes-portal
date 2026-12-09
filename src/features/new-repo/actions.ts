"use server";

import { redirect } from "next/navigation";
import { viewerSource } from "@/lib/data";
import { checkCsrf } from "@/lib/data/auth";
import { requestNewRepo } from "@/lib/data/new-repo";
import type { NewRepoResult } from "@/lib/data/new-repo-result";
import { decodeDraft, parseTipo } from "./draft";
import { pedidoEnviadoHref } from "./routes";
import { repoName, toSpec, type Draft } from "./spec";
import { firstInvalidStep } from "./validate";
import { WIZARD_PATH, stepHref } from "./wizard";

/**
 * Server Action do pedido de repositório. Confere CSRF, valida tudo de novo no servidor (o
 * rascunho veio da URL) e recusa nome já usado por um repositório ou por um pedido aberto.
 * Quem pediu é a sessão (o formulário nem tem esse campo).
 */

const field = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value : null;
};

async function nameTaken(nome: string): Promise<boolean> {
  const source = await viewerSource();
  const [monorepos, requests] = await Promise.all([
    source.listMonorepos(),
    source.listRepoRequests(),
  ]);
  const lower = nome.toLowerCase();
  const repoTaken = monorepos.some((m) => (m.repo.split("/")[1] ?? "").toLowerCase() === lower);
  const pending = requests.requests.some(
    (r) => r.nome?.toLowerCase() === lower && (r.state === "aguardando" || r.state === "criando"),
  );
  return repoTaken || pending;
}

async function submit(form: FormData, draft: Draft): Promise<NewRepoResult> {
  if (!(await checkCsrf(form))) return { ok: false, code: "csrf" };
  if (firstInvalidStep(draft) !== null) return { ok: false, code: "invalid" };
  if (await nameTaken(repoName(draft))) return { ok: false, code: "exists" };
  // `pedido_por` entra na camada de dados, a partir da sessão.
  const { pedido_por: _ignored, ...spec } = toSpec(draft, "");
  void _ignored;
  return requestNewRepo(spec);
}

export async function requestNewRepoAction(form: FormData): Promise<void> {
  const tipo = parseTipo(field(form, "tipo"));
  if (!tipo) redirect("/novo");
  const draft = decodeDraft(field(form, "spec"), tipo);
  const result = await submit(form, draft);
  if (result.ok) redirect(pedidoEnviadoHref(repoName(draft), result));
  const back = new URL(stepHref(draft, 5), "http://portal.invalid");
  back.searchParams.set("erro", result.code);
  redirect(`${WIZARD_PATH[tipo]}${back.search}#pedir`);
}
