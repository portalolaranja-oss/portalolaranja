// Integração de ESPORTES DO RIO DE JANEIRO do Portal O Laranja.
//
// Fontes: feeds RSS/Atom e APIs esportivas autorizadas configuradas no painel
// (/admin/esportes). O portal exibe notícias esportivas com foco em
// Flamengo, Fluminense, Vasco, Botafogo, clubes do interior, futebol carioca,
// esportes da Baixada Fluminense e campeonatos estaduais/nacionais.
//
// Sem fonte configurada, a seção informa que as notícias esportivas estão
// temporariamente indisponíveis — nunca usamos valores fictícios como reais.
//
// Cache local (localStorage), deduplicação por URL, auto-atualização via timer
// + foco de aba.

export interface SportSource {
  id: string;
  name: string;
  type: "rss" | "atom" | "api";
  url: string; // endpoint do feed/API autorizado
  active: boolean;
  apiKey?: string; // chave da API, se exigida (guardada no backend/localStorage)
}

export interface SportArticle {
  id: string;
  title: string;
  summary?: string;
  url: string; // link original da fonte
  image?: string;
  publishedAt: string; // ISO
  source: string; // nome da fonte
  sourceUrl?: string; // homepage da fonte
  category?: string; // "Flamengo", "Fluminense", "Vasco", "Botafogo", "Futebol carioca", etc.
}

export interface SportStatus {
  available: boolean;
  configured: boolean; // pelo menos uma fonte ativa configurada
  message: string;
  updatedAt?: string;
  sources: SportSource[];
}

const SOURCES_KEY = "ol-sport-sources-v1";
const ARTICLES_KEY = "ol-sport-articles-v1";
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hora

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

function nowIso(): string {
  return new Date().toISOString();
}

function makeId(): string {
  return `sport-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function sportCategory(title: string, summary?: string): string | undefined {
  const text = `${title} ${summary ?? ""}`.toLowerCase();
  const teams: [string, string[]][] = [
    ["Flamengo", ["flamengo", "mengão", "mengao"]],
    ["Fluminense", ["fluminense", "flu"]],
    ["Vasco", ["vasco", "gigante da colina"]],
    ["Botafogo", ["botafogo", "glorioso"]],
    ["Futebol carioca", ["carioca", "carioca"]],
    ["Clubes do interior", ["interior", "volta redenção", "madureira", "bangu", "boa vista", "americano", "portuguesa", "rio claro"]],
    ["Baixada Fluminense", ["baixada", "nova iguaçu", "nova iguaçu", "duque de caxias", "mesquita", "nilópolis", "queimados", "são joão de merití", "belford roxo", "paracambi"]],
    ["Campeonatos estaduais e nacionais", ["campeonato carioca", "brasileirão", "copinha", "copa do brasil", "estadual"]],
  ];
  for (const [label, keywords] of teams) {
    if (keywords.some((k) => text.includes(k))) return label;
  }
  return undefined;
}

/* ------------------------------------------------------------------ */
/* Fontes configuradas (admin)                                        */
/* ------------------------------------------------------------------ */

export function getConfiguredSportSources(): SportSource[] {
  try {
    const raw = localStorage.getItem(SOURCES_KEY);
    return raw ? (JSON.parse(raw) as SportSource[]) : [];
  } catch {
    return [];
  }
}

export function saveSportSources(sources: SportSource[]): void {
  try {
    localStorage.setItem(SOURCES_KEY, JSON.stringify(sources));
  } catch {
    // sem storage — segue em memória
  }
}

export function addSportSource(source: Omit<SportSource, "id">): SportSource {
  const sources = getConfiguredSportSources();
  const newSource: SportSource = { ...source, id: makeId() };
  saveSportSources([...sources, newSource]);
  return newSource;
}

export function updateSportSource(id: string, patch: Partial<SportSource>): boolean {
  const sources = getConfiguredSportSources();
  const idx = sources.findIndex((s) => s.id === id);
  const source = sources[idx];
  if (!source) return false;
  sources[idx] = { ...source, ...patch };
  saveSportSources(sources);
  return true;
}

export function removeSportSource(id: string): boolean {
  const sources = getConfiguredSportSources();
  const filtered = sources.filter((s) => s.id !== id);
  if (filtered.length === sources.length) return false;
  saveSportSources(filtered);
  return true;
}

export function toggleSportSource(id: string): boolean {
  const sources = getConfiguredSportSources();
  const idx = sources.findIndex((s) => s.id === id);
  const source = sources[idx];
  if (!source) return false;
  sources[idx] = { ...source, active: !source.active };
  saveSportSources(sources);
  return true;
}

/* ------------------------------------------------------------------ */
/* Cache de artigos                                                   */
/* ------------------------------------------------------------------ */

export function readSportCache(): SportArticle[] | null {
  try {
    const raw = localStorage.getItem(ARTICLES_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as SportArticle[];
    return Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}

function writeSportCache(articles: SportArticle[]): void {
  try {
    localStorage.setItem(ARTICLES_KEY, JSON.stringify(articles));
  } catch {
    // sem storage — segue em memória
  }
}

/* ------------------------------------------------------------------ */
/* Consulta das fontes (dados reais)                                  */
/* ------------------------------------------------------------------ */

async function fetchText(url: string, apiKey?: string): Promise<string> {
  const headers: Record<string, string> = { accept: "*/*" };
  if (apiKey) headers["authorization"] = `Bearer ${apiKey}`;
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`Falha na fonte ${url} (${res.status})`);
  return res.text();
}

function parseRss(xml: string) {
  // Parser simples de RSS sem dependências externas.
  const items: { title?: string; link?: string; pubDate?: string; description?: string; image?: string }[] = [];
  const itemBlocks = xml.split(/<item\b[^>]*>/i).slice(1);
  for (const block of itemBlocks) {
    const end = block.indexOf("</item>");
    const content = end < 0 ? block : block.slice(0, end);
    const title = extractTag(content, "title");
    const link = extractTag(content, "link");
    const pubDate = extractTag(content, "pubDate") || extractTag(content, "dc:date");
    const description = extractTag(content, "description");
    const mediaThumb = extractTag(content, "media:thumbnail")?.match(/url=["']([^"']+)["']/)?.[1];
    const enclosure = content.match(/<enclosure[^>]*url=["']([^"']+)["']/)?.[1];
    items.push({
      ...(title ? { title: title.trim() } : {}),
      ...(link ? { link: link.trim() } : {}),
      ...(pubDate ? { pubDate: pubDate.trim() } : {}),
      ...(description ? { description: description.trim() } : {}),
      ...(mediaThumb || enclosure ? { image: mediaThumb || enclosure || "" } : {}),
    });
  }
  return { items };
}

function extractTag(xml: string, tag: string): string | undefined {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i");
  const m = xml.match(re);
  if (m) return m[1];
  // tag auto-fechada
  const re2 = new RegExp(`<${tag}[^>]*?/>`, "i");
  if (re2.test(xml)) return "";
  return undefined;
}

function isoFromRssDate(dateStr?: string): string {
  if (!dateStr) return nowIso();
  try {
    const d = new Date(dateStr);
    return Number.isNaN(d.getTime()) ? nowIso() : d.toISOString();
  } catch {
    return nowIso();
  }
}

export async function fetchSportArticles(): Promise<SportArticle[]> {
  const sources = getConfiguredSportSources().filter((s) => s.active);
  if (!sources.length) {
    throw new Error("Nenhuma fonte esportiva configurada no painel.");
  }

  const articles: SportArticle[] = [];
  let lastError: unknown = null;

  for (const source of sources) {
    try {
      const text = await fetchText(source.url, source.apiKey);
      let parsed: { title?: string; link?: string; pubDate?: string; description?: string; image?: string }[] = [];

      if (source.type === "api") {
        // API esportiva: espera um array de artigos ou objeto com "articles"/"data".
        const data = JSON.parse(text);
        const arr = Array.isArray(data) ? data : data?.articles ?? data?.data ?? [];
        if (Array.isArray(arr)) {
          parsed = arr.map((a: any) => ({
            title: a.title ?? a.headline ?? a.titulo,
            link: a.url ?? a.link ?? a.linkNoticia,
            pubDate: a.publishedAt ?? a.pubDate ?? a.data ?? a.date,
            description: a.summary ?? a.description ?? a.excerpt ?? a.resumo,
            image: a.image ?? a.imagem ?? a.urlToImage,
          }));
        }
      } else {
        const feed = parseRss(text);
        parsed = feed.items;
      }

      for (const p of parsed) {
        if (!p.title || !p.link) continue;
        articles.push({
          id: makeId(),
          title: p.title,
          ...(p.description ? { summary: p.description } : {}),
          url: p.link,
          ...(p.image ? { image: p.image } : {}),
          publishedAt: isoFromRssDate(p.pubDate),
          source: source.name,
          sourceUrl: source.url,
          ...(sportCategory(p.title, p.description) ? { category: sportCategory(p.title, p.description) ?? "" } : {}),
        });
      }
    } catch (e) {
      lastError = e;
      continue;
    }
  }

  if (!articles.length) {
    throw lastError ?? new Error("Falha ao consultar as fontes esportivas.");
  }

  // Deduplicar por URL, mantendo o mais recente.
  const byUrl = new Map<string, SportArticle>();
  for (const a of articles) {
    const existing = byUrl.get(a.url);
    if (!existing || new Date(a.publishedAt).getTime() > new Date(existing.publishedAt).getTime()) {
      byUrl.set(a.url, a);
    }
  }

  const consolidated = [...byUrl.values()].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
  );
  writeSportCache(consolidated);
  return consolidated;
}

export function sportStatus(): SportStatus {
  const sources = getConfiguredSportSources();
  const active = sources.filter((s) => s.active);
  const cached = readSportCache();
  return {
    available: Boolean(cached?.length),
    configured: active.length > 0,
    message: active.length
      ? cached?.length
        ? "Notícias esportivas disponíveis (fontes RSS/API autorizadas)."
        : "Notícias esportivas temporariamente indisponíveis."
      : "Nenhuma fonte esportiva configurada no painel. Configure em /admin/esportes.",
    ...(cached?.[0]?.publishedAt ? { updatedAt: cached[0].publishedAt } : {}),
    sources,
  };
}

/* ------------------------------------------------------------------ */
/* Auto-atualização                                                   */
/* ------------------------------------------------------------------ */

export function startSportAutoRefresh(cb: () => void, intervalMs: number = CACHE_TTL_MS): () => void {
  const id = setInterval(cb, intervalMs);
  const onFocus = () => cb();
  if (typeof window !== "undefined") window.addEventListener("focus", onFocus);
  return () => {
    clearInterval(id);
    if (typeof window !== "undefined") window.removeEventListener("focus", onFocus);
  };
}

export function formatSportDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "America/Sao_Paulo",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
