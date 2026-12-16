export const csrf = () => document.querySelector("meta[name=csrf]")?.content ?? "";

/** Sends a request and always returns JSON, or throws an error written for people. */
export async function api(url, body) {
  const form = body instanceof FormData;
  let response;
  try {
    response = await fetch(url, {
      method: body === undefined ? "GET" : "POST",
      headers: { "X-CSRFToken": csrf(), ...(body && !form && { "Content-Type": "application/json" }) },
      body: form ? body : body && JSON.stringify(body),
    });
  } catch {
    throw Object.assign(new Error("The dashboard can't be reached. Check your connection."), { offline: true });
  }
  if (response.redirected) throw new Error("You've been signed out. Open the dashboard in a new tab, sign in, then come back.");
  const data = await response.json().catch(() => null);
  if (!response.ok || !data)
    throw Object.assign(new Error(data?.error ?? "That didn't work. Please try again."), { status: response.status });
  return data;
}

export async function uploadFiles(files, onProgress) {
  const done = [], problems = [];
  for (const [i, file] of [...files].entries()) {
    onProgress(`Uploading ${i + 1} of ${files.length}`);
    const form = new FormData();
    form.append("file", file);
    try {
      done.push(await api("/admin/media/upload/", form));
    } catch (e) {
      problems.push(`${file.name}: ${e.message}`);
    }
  }
  return { done, problems };
}
