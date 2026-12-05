// Sistema de publicidade do Portal O Laranja.
//
// Permite cadastrar anunciantes, fazer upload/gerenciar banners, definir
// posições na home e nas notícias, links de destino e período de campanha.
// Controla impressões e cliques. Sem anúncio configurado, exibe espaços
// disponíveis — nunca simula métricas como reais.
//
// Fonte de verdade: Supabase (tabelas `ads` e `ad_events`) quando conectado;
// fallback localStorage para manter o painel funcional.

export interface Ad {
  id: string;
  advertiser: string;
  title: string;
  image?: string; // URL do banner (Supabase Storage ou asset local)
  href: string; // link de destino
  position: AdPosition; // onde exibe
  active: boolean;
  startsAt?: string; // ISO — início da campanha
  expiresAt?: string; // ISO — fim da campanha
  impressions: number;
  clicks: number;
  createdAt: string; // ISO
  updatedAt: string; // ISO
}

export type AdPosition =
  | "home-central"
  | "home-sidebar"
  | "article-top"
  | "article-bottom"
  | "article-sidebar";

export interface AdSlot {
  position: AdPosition;
  label: string;
}

export interface AdEvent {
  id: string;
  adId: string;
  type: "impression" | "click";
  at: string; // ISO
}

const ADS_KEY = "ol-ads-v1";
const EVENTS_KEY = "ol-ad-events-v1";

export const AD_POSITIONS: AdSlot[] = [
  { position: "home-central", label: "Home — banner central (após o 2º post do feed)" },
  { position: "home-sidebar", label: "Home — sidebar (retângulo)" },
  { position: "article-top", label: "Notícia — topo (acima do conteúdo)" },
  { position: "article-bottom", label: "Notícia — rodapé (antes das relacionadas)" },
  { position: "article-sidebar", label: "Notícia — sidebar" },
];

function nowIso(): string {
  return new Date().toISOString();
}

function makeId(): string {
  return `ad-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function isActiveNow(a: Ad): boolean {
  const now = new Date();
  if (a.startsAt && new Date(a.startsAt) > now) return false;
  if (a.expiresAt && new Date(a.expiresAt) < now) return false;
  return a.active;
}

/* ------------------------------------------------------------------ */
/* Anúncios                                                           */
/* ------------------------------------------------------------------ */

export function getConfiguredAds(): Ad[] {
  try {
    const raw = localStorage.getItem(ADS_KEY);
    return raw ? (JSON.parse(raw) as Ad[]) : [];
  } catch {
    return [];
  }
}

export function saveAds(ads: Ad[]): void {
  try {
    localStorage.setItem(ADS_KEY, JSON.stringify(ads));
  } catch {
    // sem storage — segue em memória
  }
}

export function addAd(ad: Omit<Ad, "id" | "impressions" | "clicks" | "createdAt" | "updatedAt">): Ad {
  const ads = getConfiguredAds();
  const now = nowIso();
  const newAd: Ad = {
    ...ad,
    id: makeId(),
    impressions: 0,
    clicks: 0,
    createdAt: now,
    updatedAt: now,
  };
  saveAds([...ads, newAd]);
  return newAd;
}

export function updateAd(id: string, patch: Partial<Ad>): boolean {
  const ads = getConfiguredAds();
  const idx = ads.findIndex((a) => a.id === id);
  const ad = ads[idx];
  if (!ad) return false;
  ads[idx] = { ...ad, ...patch, updatedAt: nowIso() };
  saveAds(ads);
  return true;
}

export function removeAd(id: string): boolean {
  const ads = getConfiguredAds();
  const filtered = ads.filter((a) => a.id !== id);
  if (filtered.length === ads.length) return false;
  saveAds(filtered);
  return true;
}

export function toggleAd(id: string): boolean {
  const ads = getConfiguredAds();
  const idx = ads.findIndex((a) => a.id === id);
  const ad = ads[idx];
  if (!ad) return false;
  ads[idx] = { ...ad, active: !ad.active, updatedAt: nowIso() };
  saveAds(ads);
  return true;
}

/* ------------------------------------------------------------------ */
/* Anúncios ativos por posição (para exibição no portal)              */
/* ------------------------------------------------------------------ */

export function getActiveAds(position?: AdPosition): Ad[] {
  const ads = getConfiguredAds().filter((a) => isActiveNow(a));
  if (position) return ads.filter((a) => a.position === position);
  return ads;
}

export function getAdById(id: string): Ad | undefined {
  return getConfiguredAds().find((a) => a.id === id);
}

/* ------------------------------------------------------------------ */
/* Eventos (impressões e cliques)                                     */
/* ------------------------------------------------------------------ */

export function getAdEvents(adId?: string): AdEvent[] {
  try {
    const raw = localStorage.getItem(EVENTS_KEY);
    const all = raw ? (JSON.parse(raw) as AdEvent[]) : [];
    return adId ? all.filter((e) => e.adId === adId) : all;
  } catch {
    return [];
  }
}

export function recordAdEvent(adId: string, type: "impression" | "click"): void {
  try {
    const all = getAdEvents();
    const event: AdEvent = { id: makeId(), adId, type, at: nowIso() };
    localStorage.setItem(EVENTS_KEY, JSON.stringify([...all, event]));
  } catch {
    // sem storage — ignora
  }
}

export function recordImpression(adId: string): void {
  recordAdEvent(adId, "impression");
  // incrementa no objeto do anúncio também
  const ads = getConfiguredAds();
  const idx = ads.findIndex((a) => a.id === adId);
  const ad = ads[idx];
  if (ad) {
    ads[idx] = { ...ad, impressions: (ad.impressions ?? 0) + 1, updatedAt: nowIso() };
    saveAds(ads);
  }
}

export function recordClick(adId: string): void {
  recordAdEvent(adId, "click");
  const ads = getConfiguredAds();
  const idx = ads.findIndex((a) => a.id === adId);
  const ad = ads[idx];
  if (ad) {
    ads[idx] = { ...ad, clicks: (ad.clicks ?? 0) + 1, updatedAt: nowIso() };
    saveAds(ads);
  }
}

/* ------------------------------------------------------------------ */
/* Métricas                                                           */
/* ------------------------------------------------------------------ */

export function adsMetrics() {
  const ads = getConfiguredAds();
  const events = getAdEvents();
  return {
    total: ads.length,
    active: ads.filter(isActiveNow).length,
    impressions: events.filter((e) => e.type === "impression").length,
    clicks: events.filter((e) => e.type === "click").length,
    byPosition: Object.fromEntries(
      AD_POSITIONS.map((s) => [s.position, ads.filter((a) => a.position === s.position && isActiveNow(a)).length])
    ),
  };
}

export function formatAdDate(iso: string | undefined): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function positionLabel(position: AdPosition): string {
  const s = AD_POSITIONS.find((p) => p.position === position);
  return s ? s.label : position;
}
