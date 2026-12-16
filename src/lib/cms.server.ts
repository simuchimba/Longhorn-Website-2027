import type {
  ArticlePage,
  Enquiry,
  Fund,
  JobPage,
  PageData,
  SendResult,
  ServicePage,
  Site,
} from "./cms";
import snapshotFile from "./cms-snapshot.json";

// A copy of the content, shown when the website runs without the dashboard or can't reach it, so it
// never goes down with it. Refresh it with: python manage.py export_snapshot
const snapshot = snapshotFile as unknown as {
  site: Omit<Site, "forms_open">;
  pages: Record<string, PageData>;
  services: Record<string, ServicePage>;
  funds: Record<string, Fund>;
  articles: Record<string, ArticlePage>;
  jobs: Record<string, JobPage>;
  knowledge: string;
  paths: string[];
};

const FRESH_MS = 5_000;
const RETRY_MS = 10_000;
const remembered = new Map<string, { at: number; value: unknown }>();
let failedAt = 0;

function address() {
  const base = process.env["CMS_URL"]?.trim().replace(/\/$/, "");
  // A hosted website can't reach a dashboard that only runs on someone's computer.
  const onlyLocal = /^https?:\/\/(localhost|127\.|\[::1\])/.test(base ?? "");
  return onlyLocal && process.env["VERCEL"] ? undefined : base;
}

/** Returns the live answer, null if it doesn't exist, or the last known copy if the server is down. */
async function read<T>(path: string, fallback: T | undefined, remember = true): Promise<T | null> {
  const known = remembered.get(path) as { at: number; value: T | null } | undefined;
  if (remember && known && Date.now() - known.at < FRESH_MS) return known.value;
  const backup = known ? known.value : (fallback ?? null);
  const base = address();
  if (!base || Date.now() - failedAt < RETRY_MS) return backup;
  try {
    const response = await fetch(`${base}/api/${path}`, { signal: AbortSignal.timeout(5_000) });
    if (!response.ok && response.status !== 404) throw new Error(`status ${response.status}`);
    const value = response.ok ? ((await response.json()) as T) : null;
    if (remember) {
      if (remembered.size > 500) remembered.clear();
      remembered.set(path, { at: Date.now(), value });
    }
    failedAt = 0;
    return value;
  } catch (error) {
    failedAt = Date.now();
    console.error("[cms] The dashboard server can't be reached, so saved content is shown.", error);
    return backup;
  }
}

/** Own keys only, so an address such as /constructor never matches. */
const own = <T>(items: Record<string, T>, key: string): T | undefined =>
  Object.hasOwn(items, key) ? items[key] : undefined;

export async function readSite(): Promise<Site> {
  const site = (await read("site/", snapshot.site)) ?? snapshot.site;
  return { ...site, forms_open: !!address() };
}
export const readPage = (path: string, preview?: string) => {
  const query = new URLSearchParams({ path, ...(preview && { preview }) });
  return read<PageData>(`page/?${query}`, savedPage(path), !preview);
};

/** The saved copy keeps its jobs after they close, so closing dates are checked again here. */
const stillOpen = (closes: string | null) =>
  !closes || closes >= new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Lusaka" });

function savedPage(path: string): PageData | undefined {
  const page = own(snapshot.pages, path);
  return (
    page && {
      ...page,
      blocks: page.blocks.map((b) =>
        b.type === "jobs" ? { ...b, data: b.data.filter((job) => stillOpen(job.closes)) } : b,
      ),
    }
  );
}
const named = <T>(kind: string, items: Record<string, T>) => {
  return (slug: string) =>
    /^[\w-]{1,120}$/.test(slug)
      ? read<T>(`${kind}/${slug}/`, own(items, slug))
      : Promise.resolve(null);
};
export const readService = named("services", snapshot.services);
export const readFund = named("funds", snapshot.funds);
export const readArticle = named("articles", snapshot.articles);
const readSavedOrLiveJob = named("jobs", snapshot.jobs);
export async function readJob(slug: string) {
  const job = await readSavedOrLiveJob(slug);
  return job && { ...job, open: job.open && stillOpen(job.closes) };
}
export const readKnowledge = async () =>
  (await read<{ text: string }>("knowledge/", undefined))?.text ?? snapshot.knowledge;
export const readPaths = async () =>
  (await read<{ paths: string[] }>("paths/", undefined))?.paths ?? snapshot.paths;

async function send(path: string, body: FormData | object): Promise<Response | null> {
  const base = address();
  if (!base) return null;
  const form = body instanceof FormData;
  return fetch(`${base}/api/${path}`, {
    method: "POST",
    headers: {
      "x-site-key": process.env["CMS_KEY"] ?? "",
      ...(!form && { "content-type": "application/json" }),
    },
    body: form ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(form ? 40_000 : 12_000),
  }).catch(() => null);
}

async function outcome(response: Response | null, what: string): Promise<SendResult> {
  if (response?.ok) return { ok: true };
  if (response?.status === 400) {
    const body = (await response.json().catch(() => ({}))) as { errors?: Record<string, string> };
    if (body.errors) return { ok: false, errors: body.errors };
  }
  if (response?.status === 429) return { ok: false, problem: "busy" };
  if (response?.status === 410) return { ok: false, problem: "closed" };
  console.error(`[cms] ${what} could not be saved:`, response?.status ?? "no answer");
  return { ok: false, problem: "unavailable" };
}

export const postEnquiry = async (enquiry: Enquiry, visitor: string) =>
  outcome(await send("enquiries/", { ...enquiry, visitor }), "An enquiry");

export async function postApplication(form: FormData, visitor: string) {
  form.set("visitor", visitor);
  return outcome(await send("applications/", form), "A job application");
}

export const postVisit = (path: string) => send("visits/", { path });
