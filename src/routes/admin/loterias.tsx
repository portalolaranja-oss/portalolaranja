// Gerenciamento de fontes de LOTERIAS no painel do Portal O Laranja.
//
// Permite cadastrar, ativar/desativar e remover fontes autorizadas (API oficial
// ou serviço autorizado), consultar os resultados mais recentes e forçar a
// atualização. Reutiliza a camada de cache de `src/lib/lottery.ts`.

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
  Ticket,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDate } from "@/data/demo";
import {
  addLotterySource,
  fetchLotteryResults,
  lotteryStatus,
  readLotteryCache,
  removeLotterySource,
  saveLotterySources,
  toggleLotterySource,
  type LotterySource,
} from "@/lib/lottery";

export const Route = createFileRoute("/admin/loterias")({
  head: () => ({
    meta: [{ title: "Loterias — Painel O Laranja" },
      { name: "description", content: "Gerencie loterias no painel do Portal O Laranja." },
      { property: "og:title", content: "Loterias — Painel O Laranja" },
      { property: "og:description", content: "Gerencie loterias no painel do Portal O Laranja." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LotteriesAdmin,
});

function LotteriesAdmin() {
  const [sources, setSources] = useState<LotterySource[]>([]);
  const [results, setResults] = useState<any[] | null>(() => readLotteryCache());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newName, setNewName] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [newGames, setNewGames] = useState("");
  const [newKey, setNewKey] = useState("");

  const status = lotteryStatus();

  async function loadSources() {
    setSources(status.sources);
  }

  async function loadResults() {
    setLoading(true);
    try {
      const fresh = await fetchLotteryResults();
      setResults(fresh);
    } catch {
      setResults(readLotteryCache() ?? []);
    } finally {
      setLoading(false);
    }
  }

  // eslint-disable-next-line react-hooks/rules-of-hooks
  useEffect(() => {
    loadSources();
    loadResults();
  }, []);

  function gameOptions(source: LotterySource) {
    return (source.games ?? []).join(", ");
  }

  async function addSource() {
    if (!newName || !newUrl) {
      toast.error("Preencha o nome e a URL da fonte.");
      return;
    }
    const games = newGames
      .split(",")
      .map((g) => g.trim().toLowerCase())
      .filter(Boolean);
    setSaving(true);
    try {
      addLotterySource({
        name: newName.trim(),
        url: newUrl.trim(),
        active: true,
        games: games.length ? games : ["mega-sena"],
        apiKey: newKey.trim() || undefined,
      });
      setNewName("");
      setNewUrl("");
      setNewGames("");
      setNewKey("");
      loadSources();
      toast.success("Fonte de loteria cadastrada.");
    } catch (e) {
      toast.error("Não foi possível cadastrar a fonte.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(id: string) {
    toggleLotterySource(id);
    loadSources();
    toast.success("Fonte atualizada.");
  }

  async function handleRemove(id: string) {
    if (!window.confirm("Remover esta fonte de loteria?")) return;
    removeLotterySource(id);
    loadSources();
    toast.success("Fonte removida.");
  }

  return (
    <AdminLayout
      current="/admin/loterias"
      title="Resultados das loterias"
      description="Gerencie as fontes autorizadas de resultados (Mega-Sena, Lotofácil, Quina e outras)."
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
                  <AlertCircle className="h-4 w-4" />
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
            <Button variant="outline" size="sm" onClick={() => loadResults()} disabled={loading}>
              {loading ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="mr-1.5 h-3.5 w-3.5" />}
              Atualizar resultados agora
            </Button>
          </div>
        </section>

        {/* Resultados mais recentes */}
        <section className="rounded-2xl border border-border bg-card p-5 shadow-card lg:col-span-2">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Ticket className="h-5 w-5 text-primary" />
              <h2 className="text-sm font-extrabold uppercase tracking-wide">Últimos resultados</h2>
            </div>
            <Link
              to="/admin/loterias"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              Ver todos <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {loading && (
            <div className="flex items-center gap-2 rounded-xl border border-border bg-surface p-4 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Consultando fontes…
            </div>
          )}
          {!loading && (!results?.length ? (
            <div className="rounded-xl border border-dashed border-border bg-surface p-4 text-sm text-muted-foreground">
              <p className="font-semibold text-foreground">
                {status.configured ? "Nenhum resultado disponível no momento." : "Configure uma fonte autorizada para exibir resultados."}
              </p>
              <p className="mt-1 text-xs">
                Sem fonte configurada, o portal avisa que os resultados estão temporariamente indisponíveis — nunca exibe valores fictícios.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {results.slice(0, 6).map((r) => (
                <div key={`${r.game}-${r.contest}`} className="flex items-center justify-between gap-3 p-2 rounded-lg border border-border bg-surface">
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-wide text-primary">{r.name}</p>
                    <p className="text-xs text-muted-foreground">Concurso {r.contest} · {formatDate(r.updatedAt)}</p>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {r.numbers.slice(0, 6).map((n) => (
                      <span key={n} className="grid h-6 w-6 place-items-center rounded-full bg-accent font-display text-[10px] font-bold text-accent-foreground">
                        {String(n).padStart(2, "0")}
                      </span>
                    ))}
                  </div>
                  <span className="text-[10px] text-muted-foreground">{r.source}</span>
                </div>
              ))}
            </div>
          ))}
        </section>
      </section>

      {/* Cadastro / edição de fontes */}
      <section className="rounded-2xl border border-border bg-card p-5 shadow-card">
        <div className="mb-4 flex items-center gap-2">
          <Plus className="h-5 w-5 text-primary" />
          <h2 className="font-bold">Fontes autorizadas</h2>
        </div>
        <p className="mb-4 text-sm text-muted-foreground">
          Cadastre a URL de uma fonte oficial/autorizada de resultados de loteria. O portal consulta as fontes ativas,
          armazena em cache (1 hora) e nunca exibe valores fictícios como reais.
        </p>

        <form onSubmit={(e) => { e.preventDefault(); addSource(); }} className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] items-end">
          <div className="col-span-1 sm:col-span-2 lg:col-span-3 space-y-1.5">
            <Label htmlFor="lot-source-name">Nome da fonte</Label>
            <Input
              id="lot-source-name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Ex.: Caixa Loterias"
            />
          </div>
          <div className="col-span-1 sm:col-span-3 lg:col-span-4 space-y-1.5">
            <Label htmlFor="lot-source-url">URL da fonte (API/feed)</Label>
            <Input
              id="lot-source-url"
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              placeholder="https://exemplo.com/api/loterias"
            />
          </div>
          <div className="col-span-1 sm:col-span-2 lg:col-span-3 space-y-1.5">
            <Label htmlFor="lot-source-games">Modalidades (vírgula)</Label>
            <Input
              id="lot-source-games"
              value={newGames}
              onChange={(e) => setNewGames(e.target.value)}
              placeholder="mega-sena, lotofacil, quina"
            />
          </div>
          <div className="col-span-1 sm:col-span-2 lg:col-span-2 space-y-1.5">
            <Label htmlFor="lot-source-key">Chave da API (opcional)</Label>
            <Input
              id="lot-source-key"
              type="password"
              value={newKey}
              onChange={(e) => setNewKey(e.target.value)}
              placeholder="user_token / chave"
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
                <th className="pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">URL</th>
                <th className="pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Modalidades</th>
                <th className="pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground text-center">Status</th>
                <th className="pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sources.length ? (
                sources.map((s) => (
                  <tr key={s.id} className="group">
                    <td className="py-3">{s.name}</td>
                    <td className="py-3 truncate max-w-[30rem] text-muted-foreground">{s.url}</td>
                    <td className="py-3 text-muted-foreground">{gameOptions(s)}</td>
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
