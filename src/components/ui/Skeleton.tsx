/** Bloco de carregamento com o mesmo tamanho do conteúdo final (sem salto de layout). */
export function Skeleton({
  width = "100%",
  height = 16,
  radius,
}: {
  width?: number | string;
  height?: number | string;
  radius?: number | string;
}) {
  return <span className="skeleton" aria-hidden style={{ width, height, borderRadius: radius }} />;
}
