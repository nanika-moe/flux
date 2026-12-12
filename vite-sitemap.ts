import { loadEnv, type Plugin } from "vite";

const SITE_ORIGIN = "https://flux.nanika.moe";
const LISTS = [
  { type: "movie", path: "/trending/movie/week" },
  { type: "tv", path: "/trending/tv/week" },
  { type: "movie", path: "/movie/popular" },
  { type: "tv", path: "/tv/popular" },
  { type: "movie", path: "/movie/top_rated" },
  { type: "tv", path: "/tv/top_rated" },
];
const PAGES_PER_LIST = 5;

async function fetchIds(path: string, page: number, token: string): Promise<number[]> {
  const res = await fetch(`https://api.themoviedb.org/3${path}?language=en-US&page=${page}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`sitemap: TMDB answered ${res.status} for ${path}`);
  const { results } = (await res.json()) as { results: { id: number }[] };
  return results.map((item) => item.id);
}

// Flux is a static site, so the sitemap is made at build time. Each deploy refreshes it.
export function sitemap(): Plugin {
  let token = "";
  return {
    name: "flux-sitemap",
    apply: "build",
    configResolved(config) {
      token = loadEnv(config.mode, config.envDir || config.root).VITE_TMDB_API_TOKEN ?? "";
    },
    async generateBundle() {
      if (!token) throw new Error("sitemap: VITE_TMDB_API_TOKEN is missing in .env.local");
      const paths = await Promise.all(
        LISTS.flatMap(({ type, path }) =>
          Array.from({ length: PAGES_PER_LIST }, async (_, index) => {
            const ids = await fetchIds(path, index + 1, token);
            return ids.map((id) => `/title/${type}-${id}`);
          }),
        ),
      );
      const urls = ["/", ...new Set(paths.flat())];
      this.emitFile({
        type: "asset",
        fileName: "sitemap.xml",
        source: [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          ...urls.map((path) => `  <url><loc>${SITE_ORIGIN}${path}</loc></url>`),
          "</urlset>",
          "",
        ].join("\n"),
      });
    },
  };
}
