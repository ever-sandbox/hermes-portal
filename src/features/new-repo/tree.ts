/**
 * Prévia (aproximada) dos arquivos principais que o `hermes novo` gera a partir do spec. Pura e
 * só ilustrativa: a lista exata sai do engine, na issue do pedido.
 */
import { alvoId, alvoPath, type NewRepoSpec } from "./spec";

export interface PreviewFile {
  path: string;
  /** O que o arquivo é, em uma frase (vai na dica da árvore). */
  note?: string;
}

export interface TreeNode {
  name: string;
  path: string;
  note?: string;
  /** Pasta (mesmo vazia na prévia, como `src/`). */
  folder: boolean;
  children: TreeNode[];
}

const WORKFLOWS: PreviewFile[] = [
  { path: ".github/workflows/hermes.yml", note: "Hermes CI: valida cada PR e a main" },
  { path: ".github/workflows/hermes-promover.yml", note: "promoção entre ambientes por PR" },
  { path: ".github/workflows/hermes-rollback.yml", note: "rollback por PR" },
  { path: ".github/workflows/hermes-quebra-vidro.yml", note: "acesso de emergência auditado" },
];

const AI_FILES: PreviewFile[] = [
  { path: "AGENTS.md", note: "regras do monorepo para agentes de IA (fonte única)" },
  { path: "CLAUDE.md", note: "importa o AGENTS.md" },
  { path: ".github/copilot-instructions.md", note: "as mesmas regras para o Copilot" },
  { path: ".claude/skills/revisar-antes-do-pr/SKILL.md", note: "roda o hermes doctor e os checks" },
  {
    path: ".claude/skills/nova-migracao/SKILL.md",
    note: "changeSet com rollback (expand/contract)",
  },
];

const MONOREPO_AI: PreviewFile[] = [
  { path: ".claude/skills/novo-target/SKILL.md", note: "cria um target no padrão" },
  { path: ".claude/skills/novo-bounded-context/SKILL.md", note: "agrupa targets de um contexto" },
];

function rootFiles(spec: NewRepoSpec): PreviewFile[] {
  const files: PreviewFile[] = [
    { path: "README.md", note: "como rodar, testar e entregar" },
    { path: "hermes.yml", note: `ciclo de entrega, nível ${spec.seguranca.nivel}` },
    { path: ".hermes/waivers.yml", note: "exceções com prazo (começa vazio)" },
    { path: "catalog-info.yaml", note: "cadastro no catálogo" },
    { path: "Makefile", note: "local-up, test, db-migrate, local-down" },
    { path: ".devcontainer/devcontainer.json", note: "ambiente pronto para desenvolver" },
    { path: ".gitignore" },
    { path: "docs/adr/0001-registro-de-decisoes.md", note: "primeira decisão registrada" },
    { path: ".github/CODEOWNERS", note: `dono: ${spec.times.squad}` },
    { path: ".github/dependabot.yml", note: "atualização de dependências" },
  ];
  if (spec.tipo === "monorepo") {
    files.push(
      { path: `${spec.produto}.code-workspace`, note: "workspace com um target por pasta" },
      { path: "shared/contracts/README.md", note: "contratos entre targets" },
      { path: "shared/libraries/README.md", note: "bibliotecas compartilhadas" },
    );
  }
  return files;
}

const STACK_FILES: Record<NewRepoSpec["alvos"][number]["stack"], string[]> = {
  dotnet: ["{id}.sln", "src/", "tests/"],
  java: ["pom.xml", "src/main/java/", "src/test/java/"],
  angular: ["package.json", "package-lock.json", "angular.json", "src/"],
};

const STACK_LABEL = { dotnet: ".NET", java: "Java", angular: "Angular" } as const;

function targetFiles(spec: NewRepoSpec): PreviewFile[] {
  return spec.alvos.flatMap((alvo) => {
    const id = alvoId(spec.tipo, { bc: alvo.bc ?? "", nome: alvo.nome });
    const dir = alvoPath(spec.tipo, { ...alvo, bc: alvo.bc ?? "" });
    const at = (file: string) => (dir === "." ? file : `${dir}/${file}`);
    const kustomize = `infra/kubernetes/kustomize/${id}`;
    const files: PreviewFile[] = [
      { path: at("Dockerfile"), note: `imagem de ${id} (${STACK_LABEL[alvo.stack]})` },
      ...STACK_FILES[alvo.stack].map((file) => ({ path: at(file.replace("{id}", id)) })),
      { path: `${kustomize}/base/kustomization.yaml`, note: `porta ${alvo.porta}` },
      { path: `${kustomize}/overlays/dev/kustomization.yaml`, note: "entrega contínua" },
      { path: `${kustomize}/overlays/homolog/kustomization.yaml`, note: "promoção por PR" },
      { path: `${kustomize}/overlays/prod/kustomization.yaml`, note: "candidata + aprovação" },
    ];
    if (alvo.banco) {
      files.push({
        path: `infra/database/liquibase/${id}/changelog-master.xml`,
        note: "migrações (Liquibase), aplicadas antes do deploy",
      });
    }
    return files;
  });
}

/** Lista plana, sem repetição, em ordem de caminho. */
export function previewFiles(spec: NewRepoSpec): PreviewFile[] {
  const all = [
    ...rootFiles(spec),
    ...WORKFLOWS,
    ...AI_FILES,
    ...(spec.tipo === "monorepo" ? MONOREPO_AI : []),
    ...targetFiles(spec),
  ];
  const unique = new Map(all.map((file) => [file.path, file]));
  return [...unique.values()].sort((a, b) => a.path.localeCompare(b.path));
}

function insert(root: TreeNode, file: PreviewFile): void {
  const parts = file.path.split("/").filter(Boolean);
  let node = root;
  parts.forEach((name, index) => {
    const path = parts.slice(0, index + 1).join("/");
    let child = node.children.find((c) => c.name === name);
    if (!child) {
      child = { name, path, folder: false, children: [] };
      node.children.push(child);
    }
    const last = index === parts.length - 1;
    child.folder ||= !last || file.path.endsWith("/");
    if (last && file.note) child.note = file.note;
    node = child;
  });
}

function sortTree(node: TreeNode): TreeNode {
  const children = node.children
    .map(sortTree)
    .sort((a, b) => Number(b.folder) - Number(a.folder) || a.name.localeCompare(b.name));
  return { ...node, children };
}

/** Árvore de pastas (pastas antes dos arquivos, cada grupo em ordem alfabética). */
export function previewTree(spec: NewRepoSpec): TreeNode {
  const root: TreeNode = { name: spec.nome, path: "", folder: true, children: [] };
  for (const file of previewFiles(spec)) insert(root, file);
  return sortTree(root);
}
