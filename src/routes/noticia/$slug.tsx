import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { type Article } from "@/data/demo";
import { ArticlePageView } from "@/components/portal/ArticlePageView";
import { getArticleBySlug } from "@/lib/news";

export const Route = createFileRoute("/noticia/$slug")({
  head: ({ params }) => ({
    meta: [
      { title: `Notícia — Portal O Laranja` },
      { name: "description", content: "Leia a notícia completa no Portal O Laranja." },
      { property: "og:type", content: "article" },
      { property: "og:title", content: `Notícia — Portal O Laranja` },
      { property: "og:description", content: "Leia a notícia completa no Portal O Laranja." },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ArticleRouteView,
});

function ArticleRouteView() {
  const { slug } = Route.useParams();
  const [seo, setSeo] = useState<Article | null>(null);

  // Enriquece as meta tags (og / SEO) com os dados reais da notícia publicada.
  useEffect(() => {
    let active = true;
    getArticleBySlug(slug).then((a) => {
      if (active && a) setSeo(a);
    });
    return () => {
      active = false;
    };
  }, [slug]);

  // Título/descrição otimizados para SEO (usa seo_title/seo_description quando houver).
  useEffect(() => {
    if (seo && document) {
      document.title = seo.title || document.title;
      const desc = document.querySelector('meta[name="description"]');
      if (desc) desc.setAttribute("content", seo.excerpt || seo.subtitle || "");
    }
  }, [seo]);

  return <ArticlePageView slug={slug} />;
}
