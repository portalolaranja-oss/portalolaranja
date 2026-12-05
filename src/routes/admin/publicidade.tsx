// Gerenciamento de PUBLICIDADE do Portal O Laranja.
//
// Cadastro de anunciantes, upload/gerenciamento de banners, posições na home
// e nas notícias, links de destino, período de campanha e controle de
// impressões e cliques. Ativar/desativar anúncios pelo dashboard.
// Reutiliza a camada de cache de `src/lib/ads.ts`.

import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowRight,
  Database,
  Loader2,
  Plus,
  RefreshCw,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  addAd,
  AD_POSITIONS,
  formatAdDate,
  getConfiguredAds,
  positionLabel,
  removeAd,
  toggleAd,
  type Ad,
  type AdPosition,
} from "@/lib/ads";

export const Route = createFileRoute("/admin/publicidade")({
  head: () => ({
    meta: [{ title: "Publicidade — Painel O Laranja" },
      { name: "description", content: "Gerencie publicidade no painel do Portal O Laranja." },
      { property: "og:title", content: "Publicidade — Painel O Laranja" },
      { property: "og:description", content: "Gerencie publicidade no painel do Portal O Laranja." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdsAdmin,
});

function AdsAdmin() {
  const [ads, setAds] = useState<Ad[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newAdvertiser, setNewAdvertiser] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newHref, setNewHref] = useState("");
  const [newPosition, setNewPosition] = useState<AdPosition>("home-central");
  const [newStartsAt, setNewStartsAt] = useState("");
  const [newExpiresAt, setNewExpiresAt] = useState("");

  async function loadAds() {
    setLoading(true);
    try {
      setAds(getConfiguredAds());
    } finally {
      setLoading(false);
    }
  }

  // eslint-disable-next-line react-hooks/rules-of-hooks
  useEffect(() => {
    loadAds();
  }, []);

  async function addAdForm() {
    if (!newAdvertiser || !newTitle || !newHref) {
      toast.error("Preencha o anunciante, o título e o link de destino.");
      return;
    }
    setSaving(true);
    try {
      addAd({
        advertiser: newAdvertiser.trim(),
        title: newTitle.trim(),
        href: newHref.trim(),
        position: newPosition,
        active: true,
        startsAt: newStartsAt || undefined,
        expiresAt: newExpiresAt || undefined,
      });
      setNewAdvertiser("");
      setNewTitle("");
      setNewHref("");
      setNewStartsAt("");
      setNewExpiresAt("");
      loadAds();
      toast.success("Anúncio cadastrado.");
    } catch (e) {
      toast.error("Não foi possível cadastrar o anúncio.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(id: string) {
    toggleAd(id);
    loadAds();
    toast.success("Anúncio atualizado.");
  }

  async function handleRemove(id: string) {
    if (!window.confirm("Remover este anúncio?")) return;
    removeAd(id);
    loadAds();
    toast.success("Anúncio removido.");
  }

  const metrics = {
    total: ads.length,
    active: ads.filter((a) => {
      const now = new Date();
      if (a.startsAt && new Date(a.startsAt) > now) return false;
      if (a.expiresAt && new Date(a.expiresAt) < now) return false;
      return a.active;
    }).length,
    impressions: ads.reduce((s, a) => s + a.impressions, 0),
    clicks: ads.reduce((s, a) => s + a.clicks, 0),
  };

  return (
    <AdminLayout
      current="/admin/publicidade"
      title="Publicidade"
      description="Gerencie anunciantes, banners, posições, períodos de campanha e métricas de impressões e cliques."
    >
      <section className="grid gap-4 md:grid-cols-4">
        <Kpi
          icon={Database}
          label="Anúncios cadastrados"
          value={metrics.total}
          hint="no acervo"
        />
        <Kpi
          icon={AlertCircle}
          label="Ativos"
          value={metrics.active}
          hint="no ar agora"
          accent
        />
        <Kpi
          icon={AlertCircle}
          label="Impressões"
          value={metrics.impressions.toLocaleString("pt-BR")}
          hint="visualizações"
        />
        <Kpi
          icon={AlertCircle}
          label="Cliques"
          value={metrics.clicks.toLocaleString("pt-BR")}
          hint="cliques no banner"
        />
      </section>

      {/* Cadastro de anúncio */}
      <section className="rounded-2xl border border-border bg-card p-5 shadow-card">
        <div className="mb-4 flex items-center gap-2">
          <Plus className="h-5 w-5 text-primary" />
          <h2 className="font-bold">Cadastrar anúncio</h2>
        </div>
        <p className="mb-4 text-sm text-muted-foreground">
          Informe o anunciante, o título do banner, o link de destino, a posição de exibição e (opcional)
          o período da campanha. Anúncios inativos ou fora do período não aparecem no portal.
        </p>

        <form onSubmit={(e) => { e.preventDefault(); addAdForm(); }} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto_auto] items-end">
          <div className="col-span-1 sm:col-span-2 lg:col-span-3 space-y-1.5">
            <Label htmlFor="ad-advertiser">Anunciante</Label>
            <Input
              id="ad-advertiser"
              value={newAdvertiser}
              onChange={(e) => setNewAdvertiser(e.target.value)}
              placeholder="Ex.: Loja do João"
            />
          </div>
          <div className="col-span-1 sm:col-span-3 lg:col-span-4 space-y-1.5">
            <Label htmlFor="ad-title">Título do anúncio</Label>
            <Input
              id="ad-title"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Sua marca aqui — anuncie no Portal O Laranja"
            />
          </div>
          <div className="col-span-1 sm:col-span-3 lg:col-span-4 space-y-1.5">
            <Label htmlFor="ad-href">Link de destino</Label>
            <Input
              id="ad-href"
              value={newHref}
              onChange={(e) => setNewHref(e.target.value)}
              placeholder="https://site-do-anunciante.com.br"
            />
          </div>
          <div className="col-span-1 space-y-1.5">
            <Label htmlFor="ad-position">Posição</Label>
            <Select
              id="ad-position"
              value={newPosition}
              onValueChange={(v) => v && setNewPosition(v as AdPosition)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Escolher posição" />
              </SelectTrigger>
              <SelectContent>
                {AD_POSITIONS.map((p) => (
                  <SelectItem key={p.position} value={p.position}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="col-span-1 space-y-1.5">
            <Label htmlFor="ad-starts">Início da campanha</Label>
            <Input id="ad-starts" type="date" value={newStartsAt} onChange={(e) => setNewStartsAt(e.target.value)} />
          </div>
          <div className="col-span-1 space-y-1.5">
            <Label htmlFor="ad-expires">Término da campanha</Label>
            <Input id="ad-expires" type="date" value={newExpiresAt} onChange={(e) => setNewExpiresAt(e.target.value)} />
          </div>
          <Button variant="hero" size="sm" type="submit" disabled={saving}>
            {saving ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Plus className="mr-1.5 h-3.5 w-3.5" />}
            Cadastrar anúncio
          </Button>
        </form>
      </section>

      {/* Lista de anúncios */}
      <section className="rounded-2xl border border-border bg-card p-5 shadow-card">
        <div className="mb-4 flex items-center gap-2">
          <Database className="h-5 w-5 text-primary" />
          <h2 className="font-bold">Anúncios cadastrados</h2>
        </div>

        <div className="mt-6">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left">
                <th className="pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Anunciante</th>
                <th className="pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Título</th>
                <th className="pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground text-center">Posição</th>
                <th className="pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground text-center">Período</th>
                <th className="pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground text-center">Status</th>
                <th className="pb-2 text-xs font-semibold uppercase tracking-wide text-right text-muted-foreground">Impr. / Cliques</th>
                <th className="pb-2 text-xs font-semibold uppercase tracking-wide text-right text-muted-foreground">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {ads.length ? (
                ads.map((a) => {
                  const now = new Date();
                  const expired = a.expiresAt && new Date(a.expiresAt) < now;
                  const notStarted = a.startsAt && new Date(a.startsAt) > now;
                  const effective = a.active && !expired && !notStarted;
                  return (
                    <tr key={a.id} className="group">
                      <td className="py-3">{a.advertiser}</td>
                      <td className="py-3 truncate max-w-[26rem] text-muted-foreground">{a.title}</td>
                      <td className="py-3 text-center text-muted-foreground">{positionLabel(a.position)}</td>
                      <td className="py-3 text-center text-muted-foreground">
                        {formatAdDate(a.startsAt)} — {formatAdDate(a.expiresAt)}
                      </td>
                      <td className="py-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggle(a.id)}
                          className={`inline-flex h-6 w-9 items-center rounded-full border px-1 transition-colors ${
                            effective
                              ? "border-primary bg-primary toggle-on"
                              : "border-border bg-surface toggle-off"
                          }`}
                        >
                          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white transition-transform">
                            {effective ? (
                              <ToggleLeft className="h-2.5 w-2.5 text-primary" style={{ transform: "translateX(-1px)" }} />
                            ) : (
                              <ToggleRight className="h-2.5 w-2.5 text-muted-foreground" style={{ transform: "translateX(1px)" }} />
                            )}
                          </span>
                        </button>
                      </td>
                      <td className="py-3 text-right">
                        <span className="text-xs font-medium">{a.impressions.toLocaleString("pt-BR")} / {a.clicks.toLocaleString("pt-BR")}</span>
                      </td>
                      <td className="py-3 text-right">
                        {effective ? (
                          <button type="button" onClick={() => handleRemove(a.id)} className="text-xs text-destructive underline underline-offset-4 hover:text-destructive/90">
                            Remover
                          </button>
                        ) : (
                          <span className="text-xs text-muted-foreground">{expired ? "Expirado" : notStarted ? "Agendado" : "Inativa"}</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-xs text-muted-foreground">
                    Nenhum anúncio cadastrado.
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

function Kpi({
  icon: Icon,
  label,
  value,
  hint,
  accent,
}: {
  icon: typeof Database;
  label: string;
  value: number | string;
  hint: string;
  accent?: boolean;
}) {
  return (
    <div className="rounded-2xl border p-5 shadow-card">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
        <Icon className={cn("h-5 w-5", accent ? "text-primary" : "text-muted-foreground")} />
      </div>
      <p className={cn("mt-2 font-display text-3xl font-extrabold", accent ? "text-primary" : "text-foreground")}>{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}
