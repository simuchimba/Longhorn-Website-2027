import { notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import type { Picture } from "./cms";
import {
  postApplication,
  postEnquiry,
  postVisit,
  readArticle,
  readFund,
  readJob,
  readPage,
  readService,
  readSite,
} from "./cms.server";
import { visitorAddress } from "./visitor.server";

// These run on the server only. The browser calls them without ever seeing the dashboard's address.
const slug = z.string().min(1).max(120);
const path = z.string().startsWith("/").max(200);
/** Social networks need a full address for a shared picture, and saved pictures have a short one. */
const full = <T extends Picture | null>(picture: T): T =>
  picture?.url.startsWith("/")
    ? { ...picture, url: new URL(picture.url, getRequest().url).href }
    : picture;
const text = (max: number) => z.string().max(max);

export const getSite = createServerFn({ method: "GET" }).handler(() => readSite());

export const getPage = createServerFn({ method: "GET" })
  .validator(z.object({ path, preview: z.string().max(300).optional() }))
  .handler(async ({ data }) => {
    const page = await readPage(data.path, data.preview);
    if (!page) throw notFound();
    return { ...page, share_image: full(page.share_image) };
  });

export const getService = createServerFn({ method: "GET" })
  .validator(slug)
  .handler(async ({ data }) => {
    const service = await readService(data);
    if (!service) throw notFound();
    return { ...service, image: full(service.image) };
  });

export const getFund = createServerFn({ method: "GET" })
  .validator(slug)
  .handler(async ({ data }) => {
    const fund = await readFund(data);
    if (!fund) throw notFound();
    return fund;
  });

export const getArticle = createServerFn({ method: "GET" })
  .validator(slug)
  .handler(async ({ data }) => {
    const article = await readArticle(data);
    if (!article) throw notFound();
    return { ...article, cover: full(article.cover) };
  });

export const sendEnquiry = createServerFn({ method: "POST" })
  .validator(
    z.object({
      name: text(120),
      email: text(254),
      phone: text(40),
      topic: text(120),
      message: text(3000),
      page: text(200),
      website: text(200),
    }),
  )
  .handler(({ data }) => postEnquiry(data, visitorAddress(getRequest())));

export const getJob = createServerFn({ method: "GET" })
  .validator(slug)
  .handler(async ({ data }) => {
    const job = await readJob(data);
    if (!job) throw notFound();
    return job;
  });

const FIELDS = [
  "job",
  "name",
  "email",
  "phone",
  "town",
  "current_role",
  "letter",
  "consent",
  "website",
];

export const sendApplication = createServerFn({ method: "POST" })
  .validator((data: FormData) => {
    if (!(data instanceof FormData)) throw new Error("Expected a form.");
    // Passes on known fields only. The dashboard's server checks each one, and the CV itself.
    const form = new FormData();
    for (const name of FIELDS) {
      const value = data.get(name);
      if (typeof value === "string") form.set(name, value.slice(0, 6000));
    }
    const cv = data.get("cv");
    if (cv instanceof File && cv.size > 0) {
      if (cv.size > 6 * 1024 * 1024) throw new Error("The file is too large.");
      form.set("cv", cv, cv.name);
    }
    return form;
  })
  .handler(({ data }) => postApplication(data, visitorAddress(getRequest())));

export const recordVisit = createServerFn({ method: "POST" })
  .validator(path)
  .handler(async ({ data }) => {
    await postVisit(data);
  });
