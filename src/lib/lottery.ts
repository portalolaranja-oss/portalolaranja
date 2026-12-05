// Integração de RESULTADOS DAS LOTERIAS do Portal O Laranja.
//
// Fontes: URLs de APIs autorizadas configuradas no painel (/admin/loterias).
// A Caixa não oferece API pública aberta; por isso o admin configura a fonte
// (ex.: serviço oficial/autorizado) e a chave, se necessário. Sem fonte
// configurada, o portal informa que os resultados estão temporariamente
// indisponíveis — nunca usamos valores fictícios como reais.
//
// Cache local (localStorage) para não martelar a fonte e manter offline
// tolerante. Auto-atualização via timer + foco de aba.

export type LotteryGame =
  | "mega-sena"
  | "lotofacil"
  | "quina"
  | "lotomania"
  | "dupla-sena"
  | "timemania"
  | string;

export interface LotteryResult {
  game: LotteryGame;
  name: string; // nome exibido (ex.: "Mega-Sena")
  contest: string; // número do concurso
  date: string; // ISO (data do sorteio)
  numbers: number[]; // dezenas sorteadas
  extraNumbers?: number[]; // dezenas extras (dupla-sena etc.)
  prize?: string; // premiação disponível, quando a fonte informar
  source: string; // nome da fonte consultada
  updatedAt: string; // ISO (última atualização)
}

export interface LotterySource {
  id: string;
  name: string;
  url: string; // endpoint da fonte (API/feed autorizado)
  active: boolean;
  games: LotteryGame[]; // modalidades cobertas por esta fonte
  apiKey?: string; // chave da fonte, se exigida (guardada no backend/localStorage)
}

export interface LotteryStatus {
  available: boolean;
  configured: boolean; // pelo menos uma fonte ativa configurada
  message: string;
  updatedAt?: string;
  sources: LotterySource[];
}

const SOURCES_KEY = "ol-lottery-sources-v1";
const RESULTS_KEY = "ol-lottery-results-v1";
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hora

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

function nowIso(): string {
  return new Date().toISOString();
}

function gameLabel(game: LotteryGame): string {
  const labels: Record<string, string> = {
    "mega-sena": "Mega-Sena",
    "lotofacil": "Lotofácil",
    "quina": "Quina",
    "lotomania": "Lotomania",
    "dupla-sena": "Dupla Sena",
    "timemania": "Timemania",
  };
  return labels[game] ?? game;
}

/* ------------------------------------------------------------------ */
/* Fontes configuradas (admin)                                        */
/* ------------------------------------------------------------------ */

export function getConfiguredLotterySources(): LotterySource[] {
  try {
    const raw = localStorage.getItem(SOURCES_KEY);
    return raw ? (JSON.parse(raw) as LotterySource[]) : [];
  } catch {
    return [];
  }
}

export function saveLotterySources(sources: LotterySource[]): void {
  try {
    localStorage.setItem(SOURCES_KEY, JSON.stringify(sources));
  } catch {
    // sem storage — segue em memória
  }
}

export function addLotterySource(source: Omit<LotterySource, "id">): LotterySource {
  const sources = getConfiguredLotterySources();
  const newSource: LotterySource = { ...source, id: `lot-${Date.now()}-${Math.random().toString(36).slice(2, 8)}` };
  saveLotterySources([...sources, newSource]);
  return newSource;
}

export function updateLotterySource(id: string, patch: Partial<LotterySource>): boolean {
  const sources = getConfiguredLotterySources();
  const idx = sources.findIndex((s) => s.id === id);
  const source = sources[idx];
  if (!source) return false;
  sources[idx] = { ...source, ...patch };
  saveLotterySources(sources);
  return true;
}

export function removeLotterySource(id: string): boolean {
  const sources = getConfiguredLotterySources();
  const filtered = sources.filter((s) => s.id !== id);
  if (filtered.length === sources.length) return false;
  saveLotterySources(filtered);
  return true;
}

export function toggleLotterySource(id: string): boolean {
  const sources = getConfiguredLotterySources();
  const idx = sources.findIndex((s) => s.id === id);
  const source = sources[idx];
  if (!source) return false;
  sources[idx] = { ...source, active: !source.active };
  saveLotterySources(sources);
  return true;
}

/* ------------------------------------------------------------------ */
/* Cache de resultados                                                */
/* ------------------------------------------------------------------ */

export function readLotteryCache(): LotteryResult[] | null {
  try {
    const raw = localStorage.getItem(RESULTS_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as LotteryResult[];
    return Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}

function writeLotteryCache(results: LotteryResult[]): void {
  try {
    localStorage.setItem(RESULTS_KEY, JSON.stringify(results));
  } catch {
    // sem storage — segue em memória
  }
}

/* ------------------------------------------------------------------ */
/* Consulta das fontes (dados reais)                                  */
/* ------------------------------------------------------------------ */

async function fetchJson(url: string, apiKey?: string): Promise<unknown> {
  const headers: Record<string, string> = { accept: "application/json" };
  if (apiKey) headers["authorization"] = `Bearer ${apiKey}`;
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`Falha na fonte ${url} (${res.status})`);
  return res.json();
}

/**
 * Consulta as fontes de loteria ativas e consolida os resultados.
 * Cada fonte é responsável por retornar resultados no formato LotteryResult[].
 * Como o formato varia por fonte, cada fonte cadastrada pode trazer um
 * adapter simples; aqui tratamos a resposta genérica (lista de resultados)
 * e, se a fonte não estiver configurada, informamos indisponibilidade.
 */
export async function fetchLotteryResults(): Promise<LotteryResult[]> {
  const sources = getConfiguredLotterySources().filter((s) => s.active);
  if (!sources.length) {
    throw new Error("Nenhuma fonte de loteria configurada no painel.");
  }

  const results: LotteryResult[] = [];
  let lastError: unknown = null;

  for (const source of sources) {
    try {
      const data = await fetchJson(source.url, source.apiKey);
      const parsed = parseLotterySource(source, data);
      results.push(...parsed);
    } catch (e) {
      lastError = e;
      continue;
    }
  }

  if (!results.length) {
    throw lastError ?? new Error("Falha ao consultar as fontes de loteria.");
  }

  // Remove duplicatas por jogo + concurso, mantendo o mais recente.
  const byKey = new Map<string, LotteryResult>();
  for (const r of results) {
    const key = `${r.game}:${r.contest}`;
    const existing = byKey.get(key);
    if (!existing || new Date(r.updatedAt).getTime() > new Date(existing.updatedAt).getTime()) {
      byKey.set(key, r);
    }
  }

  const consolidated = [...byKey.values()].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  );
  writeLotteryCache(consolidated);
  return consolidated;
}

/**
 * Parser genérico: espera que a fonte retorne um array de resultados ou um
 * objeto com chave "results"/"loterias"/"data" contendo o array. Cada item
 * deve conter game, contest, date e numbers. A fonte cadastrada pelo admin
 * deve respeitar este contrato ou retornar algo que mapeamos aqui.
 */
function parseLotterySource(source: LotterySource, data: unknown): LotteryResult[] {
  if (!data) return [];
  const arr = Array.isArray(data) ? data : (data as any).results ?? (data as any).loterias ?? (data as any).data ?? [];
  if (!Array.isArray(arr)) return [];

  return arr
    .map((item: any): LotteryResult | null => {
      const game: LotteryGame = item.game ?? source.games[0] ?? "mega-sena";
      const numbers: number[] = Array.isArray(item.numbers)
        ? item.numbers.map((n: unknown) => Number(n)).filter((n: number) => Number.isFinite(n))
        : [];
      const extraNumbers: number[] | undefined = Array.isArray(item.extraNumbers)
        ? item.extraNumbers.map((n: unknown) => Number(n)).filter((n: number) => Number.isFinite(n))
        : undefined;
      if (!item.contest || numbers.length === 0) return null;
      return {
        game,
        name: item.name ?? gameLabel(game),
        contest: String(item.contest),
        date: item.date ?? nowIso(),
        numbers,
        ...(extraNumbers ? { extraNumbers } : {}),
        ...(item.prize != null ? { prize: String(item.prize) } : {}),
        source: item.source ?? source.name,
        updatedAt: item.updatedAt ?? nowIso(),
      };
    })
    .filter((r: LotteryResult | null): r is LotteryResult => r !== null);
}

export function lotteryStatus(): LotteryStatus {
  const sources = getConfiguredLotterySources();
  const active = sources.filter((s) => s.active);
  const cached = readLotteryCache();
  return {
    available: Boolean(cached?.length),
    configured: active.length > 0,
    message: active.length
      ? cached?.length
        ? "Resultados das loterias disponíveis (fonte autorizada)."
        : "Resultados das loterias temporariamente indisponíveis."
      : "Nenhuma fonte de loteria configurada no painel. Configure em /admin/loterias.",
    ...(cached?.[0]?.updatedAt ? { updatedAt: cached[0].updatedAt } : {}),
    sources,
  };
}

/* ------------------------------------------------------------------ */
/* Auto-atualização                                                   */
/* ------------------------------------------------------------------ */

export function startLotteryAutoRefresh(cb: () => void, intervalMs: number = CACHE_TTL_MS): () => void {
  const id = setInterval(cb, intervalMs);
  const onFocus = () => cb();
  if (typeof window !== "undefined") window.addEventListener("focus", onFocus);
  return () => {
    clearInterval(id);
    if (typeof window !== "undefined") window.removeEventListener("focus", onFocus);
  };
}

export function formatLotteryDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "America/Sao_Paulo",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
