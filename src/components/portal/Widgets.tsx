import { CloudSun, Ticket, Trophy, AlertCircle, RefreshCw } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { demoWeather, formatDate, type Article } from "@/data/demo";
import { articleLink } from "@/lib/links";
import {
  fetchLotteryResults,
  lotteryStatus,
  readLotteryCache,
  startLotteryAutoRefresh,
  type LotteryResult,
} from "@/lib/lottery";
import {
  fetchSportArticles,
  sportStatus,
  readSportCache,
  startSportAutoRefresh,
  formatSportDate,
} from "@/lib/sport";

function DemoBadge() {
  return (
    <span className="rounded-sm border border-border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
      Exemplo
    </span>
  );
}

export function Widget({
  title,
  icon,
  demo,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  demo?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-card">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wide">
          <span className="text-primary">{icon}</span>{title}
        </h2>
        {demo && <DemoBadge />}
      </div>
      {children}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Clima                                                              */
/* ------------------------------------------------------------------ */

export function WeatherWidget() {
  const w = demoWeather;
  return (
    <Widget title={`Clima em ${w.city}`} icon={<CloudSun className="h-4 w-4" />} demo>
      <div className="flex items-center justify-between">
        <p className="font-display text-5xl font-extrabold text-gradient-brand">{w.temp}°</p>
        <div className="text-right text-sm text-muted-foreground">
          <p>{w.condition}</p>
          <p>Mín {w.min}° · Máx {w.max}°</p>
        </div>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Dados ilustrativos. Previsão real em breve.</p>
    </Widget>
  );
}

/* ------------------------------------------------------------------ */
/* Loterias (dados reais da fonte autorizada configurada no painel)   */
/* ------------------------------------------------------------------ */

export function LotteryWidget() {
  const [results, setResults] = useState<LotteryResult[] | null>(() => readLotteryCache());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load(force = false) {
    setLoading(true);
    setError(null);
    try {
      const fresh = await fetchLotteryResults();
      setResults(fresh);
    } catch (e) {
      const cached = readLotteryCache();
      if (cached?.length) setResults(cached);
      else setError(e instanceof Error ? e.message : "Falha ao carregar resultados.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(false);
    const stop = startLotteryAutoRefresh(() => load(true));
    return stop;
  }, []);

  const status = lotteryStatus();
  const unavailable = !results?.length && Boolean(error);

  return (
    <Widget title="Resultados das loterias" icon={<Ticket className="h-4 w-4" />}>
      {unavailable ? (
        <div className="rounded-xl border border-dashed border-border bg-surface p-3 text-sm text-muted-foreground">
          <p className="font-semibold text-foreground">
            {error || "Resultados das loterias temporariamente indisponíveis."}
          </p>
          <p className="mt-1 text-xs">
            Configure uma fonte autorizada em <Link to="/admin/loterias" className="text-primary hover:underline">
              Painel &gt; Loterias
            </Link>
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {results.slice(0, 4).map((r) => (
            <div key={`${r.game}-${r.contest}`} className="border border-border rounded-xl p-3 bg-surface">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-bold uppercase tracking-wide text-primary">{r.name}</p>
                <span className="text-[10px] text-muted-foreground">Concurso {r.contest}</span>
              </div>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {r.numbers.map((n) => (
                  <span
                    key={n}
                    className="grid h-7 w-7 place-items-center rounded-full bg-accent font-display text-xs font-bold text-accent-foreground"
                  >
                    {String(n).padStart(2, "0")}
                  </span>
                ))}
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{formatLotteryDate(r.date)}</span>
                <span>{r.source}</span>
              </div>
            </div>
          ))}
          {results.length > 4 && (
            <p className="text-[10px] text-muted-foreground text-right">+ {results.length - 4} resultado(ns) disponível(is)</p>
          )}
        </div>
      )}
      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="text-[10px] text-muted-foreground">
          Última atualização: {status.updatedAt ? formatLotteryDate(status.updatedAt) : "—"}
        </p>
        <button
          type="button"
          onClick={() => load(true)}
          disabled={loading}
          aria-label="Atualizar loterias"
          className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-input text-muted-foreground transition-colors hover:bg-accent disabled:opacity-50"
        >
          {loading ? <RefreshCw className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
        </button>
      </div>
    </Widget>
  );
}

function formatLotteryDate(iso: string): string {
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

/* ------------------------------------------------------------------ */
/* Esportes do Rio (notícias reais de fontes RSS/API autorizadas)     */
/* ------------------------------------------------------------------ */

export function SportsWidget() {
  const [articles, setArticles] = useState<SportArticle[] | null>(() => readSportCache());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load(force = false) {
    setLoading(true);
    setError(null);
    try {
      const fresh = await fetchSportArticles();
      setArticles(fresh);
    } catch (e) {
      const cached = readSportCache();
      if (cached?.length) setArticles(cached);
      else setError(e instanceof Error ? e.message : "Falha ao carregar notícias esportivas.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(false);
    const stop = startSportAutoRefresh(() => load(true));
    return stop;
  }, []);

  const status = sportStatus();
  const unavailable = !articles?.length && Boolean(error);

  return (
    <Widget title="Esportes do Rio" icon={<Trophy className="h-4 w-4" />}>
      {unavailable ? (
        <div className="rounded-xl border border-dashed border-border bg-surface p-3 text-sm text-muted-foreground">
          <p className="font-semibold text-foreground">
            {error || "Notícias esportivas temporariamente indisponíveis."}
          </p>
          <p className="mt-1 text-xs">
            Configure uma fonte RSS/API autorizada em <Link to="/admin/esportes" className="text-primary hover:underline">
              Painel &gt; Esportes
            </Link>
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {articles.slice(0, 5).map((a) => (
            <li key={a.url} className="border-l-2 border-primary pl-3">
              <div className="flex items-center justify-between gap-2">
                <Link
                  to={a.url.startsWith("/") ? a.url : undefined}
                  className={a.url.startsWith("/") ? undefined : undefined}
                  onClick={(e) => {
                    if (!a.url.startsWith("/")) {
                      e.preventDefault();
                      window.open(a.url, "_blank", "noopener,noreferrer");
                    }
                  }}
                  className="line-clamp-2 text-sm font-semibold hover:text-primary"
                >
                  {a.title}
                </Link>
                {a.category && (
                  <span className="text-[10px] font-bold uppercase tracking-wider text-primary">{a.category}</span>
                )}
              </div>
              <time className="block text-xs text-muted-foreground">{formatSportDate(a.publishedAt)}</time>
              <p className="text-[11px] text-muted-foreground line-clamp-1">{a.summary ?? ""}</p>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="text-[10px] text-muted-foreground">
          Última atualização: {status.updatedAt ? formatSportDate(status.updatedAt) : "—"}
        </p>
        <button
          type="button"
          onClick={() => load(true)}
          disabled={loading}
          aria-label="Atualizar esportes"
          className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-input text-muted-foreground transition-colors hover:bg-accent disabled:opacity-50"
        >
          {loading ? <RefreshCw className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
        </button>
      </div>
    </Widget>
  );
}

interface SportArticle {
  id: string;
  title: string;
  summary?: string;
  url: string;
  image?: string;
  publishedAt: string;
  source: string;
  sourceUrl?: string;
  category?: string;
}

/* ------------------------------------------------------------------ */
/* Mais lidas                                                         */
/* ------------------------------------------------------------------ */

export function MostReadWidget({ articles }: { articles: Article[] }) {
  const sorted = [...articles].sort((a, b) => (b.views ?? 0) - (a.views ?? 0)).slice(0, 5);
  return (
    <Widget title="Mais lidas">
      <ol className="space-y-4">
        {sorted.map((a, i) => (
          <li key={a.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
            <span className="font-display text-3xl font-extrabold leading-none text-gradient-brand">{i + 1}</span>
            <Link to={articleLink(a.slug)} className="line-clamp-3 text-sm font-semibold leading-snug hover:text-primary">
              {a.title}
            </Link>
          </li>
        ))}
      </ol>
    </Widget>
  );
}

/* ------------------------------------------------------------------ */
/* Últimas notícias                                                   */
/* ------------------------------------------------------------------ */

export function LatestWidget({ articles }: { articles: Article[] }) {
  return (
    <Widget title="Últimas notícias">
      <ul className="space-y-3">
        {articles.slice(0, 5).map((a) => (
          <li key={a.id} className="border-l-2 border-primary pl-3">
            <time className="text-xs text-muted-foreground">{formatDate(a.publishedAt)}</time>
            <Link to={articleLink(a.slug)} className="line-clamp-2 text-sm font-semibold hover:text-primary">
              {a.title}
            </Link>
          </li>
        ))}
      </ul>
    </Widget>
  );
}
