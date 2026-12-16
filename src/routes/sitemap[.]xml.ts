import { createFileRoute } from "@tanstack/react-router";
import { readPaths } from "../lib/cms.server";

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { origin } = new URL(request.url);
        const urls = (await readPaths()).map(
          (path) => `<url><loc>${origin}${encodeURI(path)}</loc></url>`,
        );
        return new Response(
          `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join("")}</urlset>`,
          {
            headers: { "content-type": "application/xml", "cache-control": "public, max-age=600" },
          },
        );
      },
    },
  },
});
