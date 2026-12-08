/**
 * Métricas de entrega (engine v0.41.0, ADR 0035): o job `metricas` de cada push no branch padrão
 * publica o artefato `hermes-metricas` com `hermes-metricas.json` (contrato `versao: 1`). Aqui só
 * os tipos e a validação defensiva; `null` sempre quer dizer "não se sabe" (nunca zero).
 */

export const METRICS_ARTIFACT_NAME = "hermes-metricas";
export const METRICS_FILE_NAME = "hermes-metricas.json";
export const METRICS_VERSION = 1;
/** O JSON real tem dezenas de KB; o limite só barra lixo. */
export const MAX_METRICS_BYTES = 5 * 1024 * 1024;
/** Mais que isso não cabe numa página (o engine olha 30 dias). */
const MAX_ITEMS = 1000;

export const TRUNK_RULES = ["TBD001", "TBD002", "TBD003"] as const;
export type TrunkRule = (typeof TRUNK_RULES)[number];

/** Mediana e p90 de uma amostra (`null` sem amostras). */
export interface Distribution {
  mediana: number | null;
  p90: number | null;
  amostras: number | null;
  unidade: string;
}

export interface MetricsChange {
  pr: number | null;
  commit: string;
  titulo: string;
  merge: string | null;
  producao: string | null;
  lead_time_horas: number | null;
  muda_imagem: boolean | null;
  linhas: number | null;
  branch_idade_dias: number | null;
  main_vermelha: boolean | null;
  teria_bloqueado: string[];
}

export type ProductionEventKind = "entrega" | "rollback" | "hotfix";

export interface ProductionEvent {
  commit: string;
  em: string | null;
  tipo: ProductionEventKind | string;
  ambiente: string;
}

export interface Metrics {
  repositorio: string;
  versao: number;
  gerado_em: string;
  janela: { dias: number | null; de: string | null; ate: string | null };
  producao: string[];
  dora: {
    lead_time: Distribution;
    deploys: { entregas: number | null; por_semana: number | null };
    taxa_falha: { correcoes: number | null; entregas: number | null; percentual: number | null };
    mttr: Distribution;
  };
  trunk: {
    prs: number | null;
    pr_linhas: Distribution | null;
    branch_idade: Distribution | null;
    main_verde_percentual: number | null;
    teriam_bloqueado: Record<TrunkRule, number | null>;
    limites: {
      branch_idade_max_dias: number | null;
      pr_linhas_max: number | null;
      modo: string | null;
      main_vermelha: string | null;
    };
  };
  mudancas: MetricsChange[];
  producao_eventos: ProductionEvent[];
}

/** O que o portal sabe das métricas de um repositório. */
export type MetricsState =
  | { kind: "ok"; metrics: Metrics; runUrl: string | null }
  /** Nenhum artefato `hermes-metricas` no branch padrão (engine anterior à v0.41.0). */
  | { kind: "missing" }
  | { kind: "invalid"; reason: string };

type Dict = Record<string, unknown>;
const MAX_REASONS = 5;

/** Leitura com caminho: cada campo fora do contrato vira um motivo, sem copiar o valor. */
class Reader {
  readonly errors: string[] = [];

  private fail(path: string, expected: string): void {
    this.errors.push(`${path}: esperado ${expected}`);
  }

  dict(value: unknown, path: string): Dict {
    if (value !== null && typeof value === "object" && !Array.isArray(value)) return value as Dict;
    this.fail(path, "objeto");
    return {};
  }

  list(value: unknown, path: string): unknown[] {
    if (Array.isArray(value)) return value.slice(0, MAX_ITEMS);
    this.fail(path, "lista");
    return [];
  }

  str(value: unknown, path: string): string {
    if (typeof value === "string") return value;
    this.fail(path, "texto");
    return "";
  }

  optStr(value: unknown, path: string): string | null {
    return value === null || value === undefined ? null : this.str(value, path);
  }

  num(value: unknown, path: string): number | null {
    if (value === null || value === undefined) return null;
    if (typeof value === "number" && Number.isFinite(value)) return value;
    this.fail(path, "número ou null");
    return null;
  }

  bool(value: unknown, path: string): boolean | null {
    if (value === null || value === undefined) return null;
    if (typeof value === "boolean") return value;
    this.fail(path, "booleano ou null");
    return null;
  }

  strings(value: unknown, path: string): string[] {
    return this.list(value, path).map((item, i) => this.str(item, `${path}[${i}]`));
  }

  distribution(value: unknown, path: string): Distribution {
    const raw = this.dict(value, path);
    return {
      mediana: this.num(raw.mediana, `${path}.mediana`),
      p90: this.num(raw.p90, `${path}.p90`),
      amostras: this.num(raw.amostras, `${path}.amostras`),
      unidade: this.optStr(raw.unidade, `${path}.unidade`) ?? "",
    };
  }

  optDistribution(value: unknown, path: string): Distribution | null {
    return value === null || value === undefined ? null : this.distribution(value, path);
  }
}

function readChange(r: Reader, value: unknown, path: string): MetricsChange {
  const raw = r.dict(value, path);
  return {
    pr: r.num(raw.pr, `${path}.pr`),
    commit: r.str(raw.commit, `${path}.commit`),
    titulo: r.optStr(raw.titulo, `${path}.titulo`) ?? "",
    merge: r.optStr(raw.merge, `${path}.merge`),
    producao: r.optStr(raw.producao, `${path}.producao`),
    lead_time_horas: r.num(raw.lead_time_horas, `${path}.lead_time_horas`),
    muda_imagem: r.bool(raw.muda_imagem, `${path}.muda_imagem`),
    linhas: r.num(raw.linhas, `${path}.linhas`),
    branch_idade_dias: r.num(raw.branch_idade_dias, `${path}.branch_idade_dias`),
    main_vermelha: r.bool(raw.main_vermelha, `${path}.main_vermelha`),
    teria_bloqueado:
      raw.teria_bloqueado === undefined
        ? []
        : r.strings(raw.teria_bloqueado, `${path}.teria_bloqueado`),
  };
}

function readEvent(r: Reader, value: unknown, path: string): ProductionEvent {
  const raw = r.dict(value, path);
  return {
    commit: r.str(raw.commit, `${path}.commit`),
    em: r.optStr(raw.em, `${path}.em`),
    tipo: r.str(raw.tipo, `${path}.tipo`),
    ambiente: r.optStr(raw.ambiente, `${path}.ambiente`) ?? "",
  };
}

function readTrunk(r: Reader, value: unknown): Metrics["trunk"] {
  const raw = r.dict(value, "trunk");
  const blocked = r.dict(raw.teriam_bloqueado, "trunk.teriam_bloqueado");
  const limits = r.dict(raw.limites, "trunk.limites");
  return {
    prs: r.num(raw.prs, "trunk.prs"),
    pr_linhas: r.optDistribution(raw.pr_linhas, "trunk.pr_linhas"),
    branch_idade: r.optDistribution(raw.branch_idade, "trunk.branch_idade"),
    main_verde_percentual: r.num(raw.main_verde_percentual, "trunk.main_verde_percentual"),
    teriam_bloqueado: {
      TBD001: r.num(blocked.TBD001, "trunk.teriam_bloqueado.TBD001"),
      TBD002: r.num(blocked.TBD002, "trunk.teriam_bloqueado.TBD002"),
      TBD003: r.num(blocked.TBD003, "trunk.teriam_bloqueado.TBD003"),
    },
    limites: {
      branch_idade_max_dias: r.num(
        limits.branch_idade_max_dias,
        "trunk.limites.branch_idade_max_dias",
      ),
      pr_linhas_max: r.num(limits.pr_linhas_max, "trunk.limites.pr_linhas_max"),
      modo: r.optStr(limits.modo, "trunk.limites.modo"),
      main_vermelha: r.optStr(limits.main_vermelha, "trunk.limites.main_vermelha"),
    },
  };
}

function readDora(r: Reader, value: unknown): Metrics["dora"] {
  const raw = r.dict(value, "dora");
  const deploys = r.dict(raw.deploys, "dora.deploys");
  const failure = r.dict(raw.taxa_falha, "dora.taxa_falha");
  return {
    lead_time: r.distribution(raw.lead_time, "dora.lead_time"),
    deploys: {
      entregas: r.num(deploys.entregas, "dora.deploys.entregas"),
      por_semana: r.num(deploys.por_semana, "dora.deploys.por_semana"),
    },
    taxa_falha: {
      correcoes: r.num(failure.correcoes, "dora.taxa_falha.correcoes"),
      entregas: r.num(failure.entregas, "dora.taxa_falha.entregas"),
      percentual: r.num(failure.percentual, "dora.taxa_falha.percentual"),
    },
    mttr: r.distribution(raw.mttr, "dora.mttr"),
  };
}

export type ParsedMetrics = { ok: true; metrics: Metrics } | { ok: false; reason: string };

/** Valida o `hermes-metricas.json`; campos novos são ignorados, campos errados reprovam. */
export function parseMetrics(data: unknown): ParsedMetrics {
  const r = new Reader();
  const raw = r.dict(data, "raiz");
  const version = r.num(raw.versao, "versao");
  if (version !== null && version > METRICS_VERSION) {
    return {
      ok: false,
      reason: `contrato de métricas versão ${version}; o portal lê a ${METRICS_VERSION} (atualize o portal)`,
    };
  }
  if (version === null) r.errors.push("versao: esperado número");
  const window = r.dict(raw.janela, "janela");
  const metrics: Metrics = {
    repositorio: r.str(raw.repositorio, "repositorio"),
    versao: version ?? METRICS_VERSION,
    gerado_em: r.str(raw.gerado_em, "gerado_em"),
    janela: {
      dias: r.num(window.dias, "janela.dias"),
      de: r.optStr(window.de, "janela.de"),
      ate: r.optStr(window.ate, "janela.ate"),
    },
    producao: raw.producao === undefined ? [] : r.strings(raw.producao, "producao"),
    dora: readDora(r, raw.dora),
    trunk: readTrunk(r, raw.trunk),
    mudancas: r.list(raw.mudancas, "mudancas").map((c, i) => readChange(r, c, `mudancas[${i}]`)),
    producao_eventos: r
      .list(raw.producao_eventos ?? [], "producao_eventos")
      .map((e, i) => readEvent(r, e, `producao_eventos[${i}]`)),
  };
  if (r.errors.length === 0) return { ok: true, metrics };
  const more = r.errors.length - MAX_REASONS;
  const reasons = r.errors.slice(0, MAX_REASONS).join("; ");
  return {
    ok: false,
    reason: `fora do contrato de métricas: ${reasons}${more > 0 ? `; e mais ${more}` : ""}`,
  };
}
