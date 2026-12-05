import { createFileRoute } from "@tanstack/react-router";
import { WeatherAdminRoute } from "@/components/admin/WeatherAdmin";

export const Route = createFileRoute("/admin/clima")({
  head: () => ({
    meta: [{ title: "Clima — Painel O Laranja" },
      { name: "description", content: "Gerencie clima no painel do Portal O Laranja." },
      { property: "og:title", content: "Clima — Painel O Laranja" },
      { property: "og:description", content: "Gerencie clima no painel do Portal O Laranja." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: WeatherAdminRoute,
});
