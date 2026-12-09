"use client";

import { useEffect, useState } from "react";
import { alvoId, alvoPath, repoName, type Categoria, type Tipo } from "./spec";

/**
 * Prévia ao vivo (melhoria progressiva): o servidor já renderiza o valor; com JavaScript, ele
 * acompanha a digitação. Lê o formulário inteiro a cada `input` e recalcula com as mesmas funções
 * puras do servidor, então a prévia nunca diverge do que será pedido.
 */

type Echo = { kind: "nome" } | { kind: "alvo"; tipo: Tipo; index: number; part: "id" | "pasta" };

const read = (data: FormData, name: string) => {
  const value = data.get(name);
  return typeof value === "string" ? value : "";
};

function compute(echo: Echo, data: FormData): string {
  if (echo.kind === "nome") {
    const name = repoName({
      bu: read(data, "bu"),
      vertical: read(data, "vertical"),
      produto: read(data, "produto"),
    });
    return name || "<bu>-<vertical>-<produto>";
  }
  const at = (field: string) => read(data, `a${echo.index}_${field}`);
  const alvo = { bc: at("bc"), nome: at("nome"), categoria: at("categoria") as Categoria };
  const text = echo.part === "id" ? alvoId(echo.tipo, alvo) : alvoPath(echo.tipo, alvo);
  return text || "…";
}

export function LiveEcho({
  form,
  echo,
  initial,
  className = "mono",
}: {
  form: string;
  echo: Echo;
  initial: string;
  className?: string;
}) {
  const [value, setValue] = useState(initial);
  const key = JSON.stringify(echo);
  useEffect(() => {
    const element = document.getElementById(form);
    if (!(element instanceof HTMLFormElement)) return;
    const parsed = JSON.parse(key) as Echo;
    const update = () => setValue(compute(parsed, new FormData(element)));
    element.addEventListener("input", update);
    element.addEventListener("change", update);
    return () => {
      element.removeEventListener("input", update);
      element.removeEventListener("change", update);
    };
  }, [form, key]);
  return <span className={className}>{value}</span>;
}
