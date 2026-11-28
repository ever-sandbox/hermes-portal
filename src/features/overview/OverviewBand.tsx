import type { BrandManifest } from "@/lib/brand/brand";
import type { Tone } from "@/lib/labels";

export interface OverviewStat {
  label: string;
  value: number;
  tone?: Tone;
}

/**
 * Faixa de abertura com números-chave. Se o pacote de marca trouxer vídeo de fundo, ele toca
 * atrás de um véu (mudo, em loop, oculto para quem prefere menos movimento).
 */
export function OverviewBand({
  brand,
  title,
  subtitle,
  stats,
}: {
  brand: BrandManifest;
  title: string;
  subtitle: string;
  stats: OverviewStat[];
}) {
  return (
    <section
      className={brand.backgroundVideo ? "overview overview-media" : "overview"}
      aria-labelledby="overview-title"
    >
      {brand.backgroundVideo && (
        <video
          className="overview-video"
          src={brand.backgroundVideo}
          autoPlay
          muted
          loop
          playsInline
          aria-hidden
        />
      )}
      <div className="overview-content">
        <p className="overview-eyebrow">{brand.name}</p>
        <h1 id="overview-title">{title}</h1>
        <p className="overview-sub">{subtitle}</p>
      </div>
      <dl className="overview-counts">
        {stats.map((stat) => (
          <div key={stat.label} className={stat.tone ? `tone-${stat.tone}` : undefined}>
            <dt>{stat.label}</dt>
            <dd className="num">{stat.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
