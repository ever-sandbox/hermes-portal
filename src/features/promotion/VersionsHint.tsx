import { Term } from "@/components/ui/Term";
import { GLOSSARY } from "./glossary";

/** Dica do painel de versões, com os termos explicados no hover. */
export function VersionsHint() {
  return (
    <>
      Versão e <Term label={GLOSSARY.digest}>digest</Term> de cada target em cada ambiente, e quando
      e por qual PR entrou. <Term label={GLOSSARY.rc}>rc</Term> = candidata a release.
    </>
  );
}
