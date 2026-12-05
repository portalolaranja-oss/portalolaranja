import { createFileRoute } from "@tanstack/react-router";
import { MetaSocialRoute } from "@/components/admin/MetaSocial";

export const Route = createFileRoute("/admin/redes")({
  head: () => ({
    meta: [{ title: "Redes sociais — Painel O Laranja" },
      { name: "description", content: "Gerencie redes no painel do Portal O Laranja." },
      { property: "og:title", content: "Redes sociais — Painel O Laranja" },
      { property: "og:description", content: "Gerencie redes no painel do Portal O Laranja." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MetaSocialRoute,
});
