/** Slot de publicidade: exibe o(s) anúncio(s) ativo(s) para uma posição dada,
 *  registrando impressões e cliques. Se não houver anúncio ativo, exibe
 *  aviso de espaço disponível (nunca simula métricas como reais).
 */

import { AdBanner } from "@/components/portal/AdBanner";
import { getActiveAds, recordImpression } from "@/lib/ads";
import { useEffect, useState } from "react";
import { type AdPosition } from "@/lib/ads";

export interface AdSlotProps {
  position: AdPosition;
  variant?: "horizontal" | "square";
  label?: string;
}

export function AdSlot({ position, variant = "horizontal", label }: AdSlotProps) {
  const [ads, setAds] = useState<ReturnType<typeof getActiveAds>>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const active = getActiveAds(position);
    setAds(active);
    setLoaded(true);
    // Registra impressão apenas no cliente (evita efeito colateral no SSR).
    if (typeof window !== "undefined" && active[0]) {
      recordImpression(active[0].id);
    }
  }, [position]);

  if (!loaded) return null;

  const ad = ads[0]; // exibe o primeiro anúncio ativo da posição

  if (!ad) {
    return (
      <aside className="space-y-1.5">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Publicidade
        </p>
        <div className="rounded-2xl border border-dashed border-border bg-surface p-6 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Espaço publicitário disponível — {label ?? position}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Cadastre um anúncio em <a href="/admin/publicidade" className="text-primary hover:underline">
              Painel &gt; Publicidade
            </a>
          </p>
        </div>
      </aside>
    );
  }

  return <AdBanner ad={ad} variant={variant} />;
}
