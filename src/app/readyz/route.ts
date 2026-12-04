import { isReady } from "@/lib/data/ready";

export const dynamic = "force-dynamic";

/** Pronto para receber tráfego. Só diz sim ou não. */
export async function GET() {
  const ready = await isReady();
  return Response.json(
    { status: ready ? "ok" : "indisponivel" },
    { status: ready ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
