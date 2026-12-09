/** Explicações curtas (tooltips) para quem não é de DevOps. */
export const GLOSSARY = {
  digest:
    "Digest: a impressão digital da imagem. Mesmo digest = exatamente o mesmo código rodando.",
  rc: "rc (release candidate): versão congelada numa candidata, esperando o aceite para ir à produção.",
  candidate:
    "Candidata: pacote congelado de versões que alguém do aceite (UAT) aprova antes de entrar em produção.",
  noVersion:
    "Sem versão: imagem publicada por um engine antigo, sem SemVer. Vale o digest; ao lado, o commit do build quando se sabe.",
  frozen:
    "Congelado: o hermes.yml pausou este ambiente (ciclo.entrega.pausar). Ninguém promove até liberar.",
} as const;
