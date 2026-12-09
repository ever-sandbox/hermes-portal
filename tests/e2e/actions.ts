import { readFileSync } from "node:fs";
import type { SendOptions } from "./portal";

/** IDs das Server Actions no build e o formulário como o navegador sem JavaScript o envia. */

interface Manifest {
  node: Record<string, { workers: Record<string, unknown> }>;
}

function actions(): Array<[string, string[]]> {
  const text = readFileSync(".next/server/server-reference-manifest.json", "utf-8");
  const { node } = JSON.parse(text) as Manifest;
  return Object.entries(node).map(([id, { workers }]) => [id, Object.keys(workers)]);
}

const EVERYWHERE = "app/_not-found/page";

function find(match: (pages: string[]) => boolean): string {
  const found = actions().find(([, pages]) => match(pages));
  if (!found) throw new Error("Server Action não achada no build");
  return found[0];
}

export const promoteActionId = () =>
  find((p) => p.includes("app/monorepos/[repo]/ambientes/page") && !p.includes(EVERYWHERE));
export const newRepoActionId = () =>
  find((p) => p.includes("app/novo/monorepo/page") && !p.includes(EVERYWHERE));
export const signOutActionId = () => find((p) => p.includes(EVERYWHERE));

const BOUNDARY = "limite-do-teste";

export function actionPost(id: string, fields: Record<string, string>): SendOptions {
  const all = {
    [`$ACTION_ID_${id}`]: "",
    ambiente: "homolog",
    target: "",
    motivo: "teste automatizado",
    voltar: "/monorepos/loja/ambientes",
    ...fields,
  };
  const parts = Object.entries(all).map(
    ([name, text]) =>
      `--${BOUNDARY}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${text}\r\n`,
  );
  return {
    method: "POST",
    headers: { "Content-Type": `multipart/form-data; boundary=${BOUNDARY}` },
    body: `${parts.join("")}--${BOUNDARY}--\r\n`,
  };
}
