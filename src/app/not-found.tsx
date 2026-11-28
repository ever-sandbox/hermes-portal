import Link from "next/link";

export default function NotFound() {
  return (
    <>
      <h1>Não encontrado</h1>
      <p className="muted">
        Não há relatório do Hermes para este endereço. <Link href="/">Voltar aos produtos</Link>.
      </p>
    </>
  );
}
