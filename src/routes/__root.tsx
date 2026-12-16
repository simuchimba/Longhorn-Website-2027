import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useLocation,
  useRouter,
  useSearch,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { z } from "zod";

import appCss from "../styles.css?url";
import { ChatAssistant } from "../components/chat-assistant";
import { SiteHeader, SiteFooter } from "../components/site-shell";
import { getSite, recordVisit } from "../lib/cms.functions";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link to="/" className="button">
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  // "preview" opens an unpublished draft from the dashboard.
  validateSearch: z.object({ preview: z.string().max(300).optional().catch(undefined) }),
  loader: () => getSite(),
  staleTime: 60_000,
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Longhorn Associates" },
      {
        name: "description",
        content: "Investment and financial services for a brighter future in Zambia.",
      },
      { name: "author", content: "Longhorn Associates" },
      { property: "og:title", content: "Longhorn Associates" },
      {
        property: "og:description",
        content: "Investment and financial services for a brighter future in Zambia.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;450;500;550;600;650;700&family=Manrope:wght@400;500;600;650;700;750;800&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

/** Adds one to the page's daily count. Nothing about the visitor is sent or stored. */
function CountVisits() {
  const path = useLocation({ select: (l) => l.pathname });
  const { preview } = useSearch({ strict: false });
  useEffect(() => {
    if (preview || navigator.webdriver) return;
    const timer = setTimeout(() => void recordVisit({ data: path }).catch(() => {}), 1500);
    return () => clearTimeout(timer);
  }, [path, preview]);
  return null;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const { assistant } = Route.useLoaderData();
  const { preview } = useSearch({ strict: false });

  return (
    <QueryClientProvider client={queryClient}>
      {/* Keep Outlet inside the shared shell so every child route renders. */}
      <SiteHeader />
      <main id="main-content">
        <Outlet />
      </main>
      <SiteFooter />
      {assistant && !preview && <ChatAssistant {...assistant} />}
      <CountVisits />
    </QueryClientProvider>
  );
}
