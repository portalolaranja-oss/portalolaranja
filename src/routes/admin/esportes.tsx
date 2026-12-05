// Gerenciamento de fontes de ESPORTES no painel do Portal O Laranja.
//
// Permite cadastrar feeds RSS/Atom e APIs esportivas autorizadas, ativar/
// desativar, remover, consultar as últimas notícias e forçar atualização.
// Reutiliza a camada de cache de `src/lib/sport.ts`.

import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowRight,
  Database,
  Loader2,
  Plus,
  RefreshCw,
  Rss,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDate } from "@/data/demo";
import {
  addSportSource,
  fetchSportArticles,
  readSportCache,
  removeSportSource,
  sportStatus,
  toggleSportSource,
  type SportSource,
} from "@/lib/sport";

export const Route = createFileRoute("/admin/esportes")({
  head: () => ({
    meta: [{ title: "Esportes — Painel O Laranja" },
      { name: "description", content: "Gerencie esportes no painel do Portal O Laranja." },
      { property: "og:title", content: "Esportes — Painel O Laranja" },
      { property: "og:description", content: "Gerencie esportes no painel do Portal O Laranja." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SportsAdmin,
});

function SportsAdmin() {
  const [sources, setSources] = useState<SportSource[]>([]);
  const [articles, setArticles] = useState<any[] | null>(() => readSportCache());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newName, setNewName] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [newType, setNewType] = useState<"rss" | "atom" | "api">("rss");
  const [newKey, setNewKey] = useState("");

  const status = sportStatus();

  async function loadSources() {
    setSources(status.sources);
  }

  async function loadArticles() {
    setLoading(true);
    try {
      const fresh = await fetchSportArticles();
      setArticles(fresh);
    } catch {
      setArticles(readSportCache() ?? []);
    } finally {
      setLoading(false);
    }
  }

  // eslint-disable-next-line react-hooks/rules-of-hooks
  useEffect(() => {
    loadSources();
    loadArticles();
  }, []);

  async function addSource() {
    if (!newName || !newUrl) {
      toast.error("Preencha o nome e a URL da fonte.");
      return;
    }
    setSaving(true);
    try {
      addSportSource({
        name: newName.trim(),
        url: newUrl.trim(),
        type: newType,
        active: true,
        apiKey: newKey.trim() || undefined,
      });
      setNewName("");
      setNewUrl("");
      setNewKey("");
      loadSources();
      toast.success("Fonte esportiva cadastrada.");
    } catch (e) {
      toast.error("Não foi possível cadastrar a fonte.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(id: string) {
    toggleSportSource(id);
    loadSources();
    toast.success("Fonte atualizada.");
  }

  async function handleRemove(id: string) {
    if (!window.confirm("Remover esta fonte esportiva?")) return;
    removeSportSource(id);
    loadSources();
    toast.success("Fonte removida.");
  }

  return (
    <AdminLayout
      current="/admin/esportes"
      title="Esportes do Rio de Janeiro"
      description="Gerencie fontes RSS/Atom e APIs esportivas autorizadas (Flamengo, Fluminense, Vasco, Botafogo e mais)."
    >
      <section className="grid gap-4 md:grid-cols-3">
        {/* Status */}
        <section className="rounded-2xl border border-border bg-card p-5 shadow-card">
          <div className="mb-3 flex items-center gap-2">
            <Database className="h-5 w-5 text-primary" />
            <h2 className="text-sm font-extrabold uppercase tracking-wide">Status da integração</h2>
          </div>
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              {status.available ? (
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500">
                  <Rss className="h-4 w-4" />
                </span>
              ) : (
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-amber-500">
                  <AlertCircle className="h-4 w-4" />
                </span>
              )}
              <div className="min-w-0">
                <p className="text-sm font-semibold">{status.available ? "Disponível" : "Indisponível"}</p>
                <p className="text-xs text-muted-foreground">{status.message}</p>
                {status.updatedAt && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Última atualização: {formatDate(status.updatedAt as string)}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center justify-between mt-3">
              <p className="text-xs text-muted-foreground">Fontes ativas</p>
              <span className="text-sm font-semibold">{status.sources.filter((s) => s.active).length}</span>
            </div>
            <Button variant="outline" size="sm" onClick={() => loadArticles()} disabled={loading}>
              {loading ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="mr-1.5 h-3.5 w-3.5" />}
              Atualizar notícias agora
            </Button>
          </div>
        </section>

        {/* Últimas notícias */}
        <section className="rounded-2xl border border-border bg-card p-5 shadow-card lg:col-span-2">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Rss className="h-5 w-5 text-primary" />
              <h2 className="text-sm font-extrabold uppercase tracking-wide">Últimas notícias esportivas</h2>
            </div>
            <Link
              to="/admin/esportes"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              Ver todas <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {loading && (
            <div className="flex items-center gap-2 rounded-xl border border-border bg-surface p-4 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Consultando fontes…
            </div>
          )}
          {!loading && (!articles?.length ? (
            <div className="rounded-xl border border-dashed border-border bg-surface p-4 text-sm text-muted-foreground">
              <p className="font-semibold text-foreground">
                {status.configured ? "Nenhuma notícia disponível no momento." : "Configure uma fonte RSS/API autorizada para exibir notícias."}
              </p>
              <p className="mt-1 text-xs">
                Sem fonte configurada, o portal avisa que as notícias estão temporariamente indisponíveis — nunca exibe valores fictícios.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {articles.slice(0, 6).map((a) => (
                <div key={a.url} className="border-l-2 border-primary pl-3">
                  <div className="flex items-start gap-2">
                    <Link
                      to={a.url.startsWith("/") ? a.url : undefined}
                      className="line-clamp-2 text-sm font-semibold hover:text-primary"
                      onClick={(e) => {
                        if (!a.url.startsWith("/")) {
                          e.preventDefault();
                          window.open(a.url, "_blank", "noopener,noreferrer");
                        }
                      }}
                    >
                      {a.title}
                    </Link>
                    {a.category && (
                      <span className="ml-auto text-[10px] font-bold uppercase tracking-wider text-primary">
                        {a.category}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground line-clamp-1">{a.summary ?? ""}</p>
                  <time className="block text-xs text-muted-foreground">
                    {formatDate(a.publishedAt)} · {a.source}
                  </time>
                </div>
              ))}
            </div>
          ))}
        </section>
      </section>

      {/* Cadastro de fontes */}
      <section className="rounded-2xl border border-border bg-card p-5 shadow-card">
        <div className="mb-4 flex items-center gap-2">
          <Plus className="h-5 w-5 text-primary" />
          <h2 className="font-bold">Fontes esportivas autorizadas</h2>
        </div>
        <p className="mb-4 text-sm text-muted-foreground">
          Cadastre feeds RSS/Atom ou APIs esportivas autorizadas. O portal consome as fontes ativas, armazena em cache
          (1 hora) e nunca exibe notícias fictícias como reais.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            addSource();
          }}
          className="grid gap-3 sm:grid-cols-[1fr_1fr_auto_auto] items-end"
        >
          <div className="col-span-1 sm:col-span-3 lg:col-span-4 space-y-1.5">
            <Label htmlFor="sport-source-name">Nome da fonte</Label>
            <Input
              id="sport-source-name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Ex.: Globo Esporte RSS"
            />
          </div>
          <div className="col-span-1 sm:col-span-3 lg:col-span-4 space-y-1.5">
            <Label htmlFor="sport-source-url">URL do feed/API</Label>
            <Input
              id="sport-source-url"
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              placeholder="https://exemplo.com/rss/esportes"
            />
          </div>
          <div className="col-span-1 space-y-1.5">
            <Label htmlFor="sport-source-type">Tipo</Label>
            <select
              id="sport-source-type"
              value={newType}
              onChange={(e) => setNewType(e.target.value as "rss" | "atom" | "api")}
              className="flex h-9 w-full cursor-pointer rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="rss">RSS</option>
              <option value="atom">Atom</option>
              <option value="api">API</option>
            </select>
          </div>
          <div className="col-span-1 space-y-1.5">
            <Label htmlFor="sport-source-key">Chave da API (opcional)</Label>
            <Input
              id="sport-source-key"
              type="password"
              value={newKey}
              onChange={(e) => setNewKey(e.target.value)}
              placeholder="chave da API"
              autoComplete="off"
            />
          </div>
          <Button variant="hero" size="sm" type="submit" disabled={saving}>
            {saving ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Plus className="mr-1.5 h-3.5 w-3.5" />}
            Cadastrar fonte
          </Button>
        </form>

        <div className="mt-6">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left">
                <th className="pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Nome</th>
                <th className="pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Tipo</th>
                <th className="pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">URL</th>
                <th className="pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground text-center">Status</th>
                <th className="pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sources.length ? (
                sources.map((s) => (
                  <tr key={s.id} className="group">
                    <td className="py-3">{s.name}</td>
                    <td className="py-3 text-muted-foreground">{s.type}</td>
                    <td className="py-3 truncate max-w-[28rem] text-muted-foreground">{s.url}</td>
                    <td className="py-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleToggle(s.id)}
                        className={`inline-flex h-6 w-9 items-center rounded-full border px-1 transition-colors ${
                          s.active
                            ? "border-primary bg-primary toggle-on"
                            : "border-border bg-surface toggle-off"
                        }`}
                      >
                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white transition-transform">
                          {s.active ? (
                            <ToggleLeft className="h-2.5 w-2.5 text-primary" style={{ transform: "translateX(-1px)" }} />
                          ) : (
                            <ToggleRight className="h-2.5 w-2.5 text-muted-foreground" style={{ transform: "translateX(1px)" }} />
                          )}
                        </span>
                      </button>
                    </td>
                    <td className="py-3 text-right">
                      {s.active ? (
                        <button type="button" onClick={() => handleRemove(s.id)} className="text-xs text-destructive underline underline-offset-4 hover:text-destructive/90">
                          Remover
                        </button>
                      ) : (
                        <span className="text-xs text-muted-foreground">Inativa</span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-xs text-muted-foreground">
                    Nenhuma fonte cadastrada.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </AdminLayout>
  );
}
