export const base = import.meta.env.VITE_API_URL || "http://localhost:8080";
export const match = "/matches/demo";
export async function api(path, body) {
  const token = JSON.parse(sessionStorage.session || "null")?.token;
  const privateRead = !body && path === match + "/predictions";
  const r = await fetch(base + "/api" + path, {
    method: body ? "POST" : "GET",
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...((body || privateRead) && token ? { Authorization: "Bearer " + token } : {}),
    },
    cache: privateRead ? "no-store" : "default",
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok)
    throw Error(
      {
        400: "Check your input.",
        401: "Check your credentials or sign in again.",
        403: "Access denied.",
        409: "Already registered, already predicted or over locked.",
        422: "Please keep chat respectful.",
        429: "Five messages in ten seconds. Try again shortly.",
      }[r.status] || "Service unavailable",
    );
  return r.json();
}
