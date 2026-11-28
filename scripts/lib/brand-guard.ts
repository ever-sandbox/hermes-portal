/**
 * O repositório é público: só o pacote neutro (`brand/default/`) pode ser versionado.
 * Fontes (licença comercial), mídia de marca e pacotes fora de brand/default reprovam.
 */
const FONT = /\.(woff2?|ttf|otf|eot)$/i;
const MEDIA = /\.(mp4|webm|mov)$/i;
const ALLOWED_BRAND = /^brand\/(brand\.schema\.json|default\/)/;

export function brandViolations(paths: readonly string[]): string[] {
  return paths.flatMap((path) => {
    if (FONT.test(path)) return [`${path}: fonte não pode ser versionada`];
    if (MEDIA.test(path)) return [`${path}: mídia de marca fica no pacote externo`];
    if (path.startsWith("public/brand/")) return [`${path}: gerado por npm run brand`];
    if (path.startsWith("brand/") && !ALLOWED_BRAND.test(path)) {
      return [`${path}: só brand/default/ fica no repo (use HERMES_BRAND_DIR)`];
    }
    return [];
  });
}
