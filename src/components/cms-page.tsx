import { Link, useLoaderData, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import type { PageData } from "../lib/cms";
import { getPage } from "../lib/cms.functions";
import { pageHead } from "../lib/site";
import { Blocks } from "./blocks";

export function PageIntro({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <section className="page-intro site-width">
      <Link to="/" className="breadcrumb">
        Home <span>/</span> {eyebrow || title}
      </Link>
      {eyebrow && <span className="eyebrow">{eyebrow}</span>}
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </section>
  );
}

/** Lets the dashboard show a draft beside its editor: clicking a section opens it for editing. */
function PreviewLink({
  path,
  preview,
  show,
}: {
  path: string;
  preview: string;
  show: (page: PageData) => void;
}) {
  useEffect(() => {
    const editor = window.parent;
    if (editor === window) return;
    let latest = 0;
    // An older answer never replaces a newer one.
    const refresh = async () => {
      const turn = ++latest;
      const page = await getPage({ data: { path, preview } }).catch(() => null);
      if (page && turn === latest) show(page);
    };
    const hear = (event: MessageEvent) => {
      if (event.source !== editor) return;
      const data = event.data as { type?: string; id?: string } | null;
      if (data?.type === "cms:refresh") void refresh();
      if (data?.type === "cms:focus" && data.id) {
        const section = document.querySelector(`[data-block="${CSS.escape(data.id)}"]`);
        section?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    };
    const click = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest("a")) {
        event.preventDefault();
        event.stopPropagation();
      }
      const id = target.closest<HTMLElement>("[data-block]")?.dataset["block"];
      if (id) editor.postMessage({ type: "cms:select", id }, "*");
      else if (target.closest(".page-intro"))
        editor.postMessage({ type: "cms:select", id: "intro" }, "*");
    };
    document.documentElement.classList.add("cms-preview");
    window.addEventListener("message", hear);
    document.addEventListener("click", click, true);
    editor.postMessage({ type: "cms:ready" }, "*");
    return () => {
      latest = -1;
      document.documentElement.classList.remove("cms-preview");
      window.removeEventListener("message", hear);
      document.removeEventListener("click", click, true);
    };
  }, [path, preview, show]);
  return null;
}

function CmsPage() {
  const published = useLoaderData({ strict: false }) as PageData;
  const [draft, setDraft] = useState<PageData | null>(null);
  const page = draft?.path === published.path ? draft : published;
  const { preview } = useSearch({ strict: false });
  return (
    <>
      {preview && <PreviewLink path={published.path} preview={preview} show={setDraft} />}
      {page.show_intro && (
        <PageIntro
          eyebrow={page.eyebrow}
          title={page.heading || page.name}
          description={page.intro}
        />
      )}
      <Blocks blocks={page.blocks} />
    </>
  );
}

/** Route options for a page whose content comes from the dashboard. */
export function cmsRoute(path: string | ((splat: string) => string)) {
  return {
    loaderDeps: ({ search }: { search: { preview?: string | undefined } }) => ({
      preview: search.preview,
    }),
    loader: ({ params, deps }: { params: unknown; deps: { preview: string | undefined } }) =>
      getPage({
        data: {
          path:
            typeof path === "string" ? path : path((params as { _splat?: string })._splat ?? ""),
          ...(deps.preview && { preview: deps.preview }),
        },
      }),
    head: ({
      loaderData,
      match,
    }: {
      loaderData?: PageData | undefined;
      match: { search: { preview?: string | undefined } };
    }) => {
      if (!loaderData) return {};
      const head = pageHead(
        loaderData.seo_title,
        loaderData.seo_description,
        loaderData.share_image,
      );
      if (match.search.preview) head.meta.push({ name: "robots", content: "noindex" });
      return head;
    },
    component: CmsPage,
  };
}
