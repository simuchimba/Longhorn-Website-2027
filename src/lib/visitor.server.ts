/** The visitor's address, used only to limit repeated requests. */
export const visitorAddress = (request: Request) =>
  // Vercel sets x-forwarded-for itself, while anyone could send it a made-up Cloudflare header.
  (process.env["VERCEL"] ? null : request.headers.get("cf-connecting-ip")) ??
  request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
  "local";
