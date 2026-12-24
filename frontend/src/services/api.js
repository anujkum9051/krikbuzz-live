export const base = import.meta.env.VITE_API_URL || "http://localhost:8080";
export const match = "/matches/demo";
let pending,
  version = 0;
export const session = () => JSON.parse(sessionStorage.session || "null");
export function remember(data) {
  version++;
  sessionStorage.session = JSON.stringify(data);
  window.dispatchEvent(new Event("kb-session"));
}
export async function restore() {
  if (pending) return pending;
  const request = version;
  pending = api("/auth/refresh", {})
    .then((data) => {
      if (request === version) remember(data);
    })
    .catch((err) => {
      if (err.status === 401) {
        if (request === version) remember(null);
        return;
      }
      throw err;
    })
    .finally(() => {
      pending = null;
    });
  return pending;
}
export async function api(path, body, retry = true) {
  const auth = path.startsWith("/auth/");
  const privateCall = !auth && (body || path === match + "/predictions");
  const token = privateCall ? session()?.token : null;
  const r = await fetch(base + "/api" + path, {
    method: body ? "POST" : "GET",
    credentials: auth ? "include" : "omit",
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(auth ? { "X-KB-Session": "1" } : {}),
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    cache: "no-store",
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(path === "/matches" ? 75000 : 12000),
  });
  if (r.status === 401 && privateCall && retry && token) {
    const user = session()?.user.id;
    if (session()?.token === token) await restore();
    if (user && session()?.user.id === user) return api(path, body, false);
  }
  if (!r.ok)
    throw Object.assign(
      Error(
        {
          400: "Check your input.",
          401: "Check your credentials or sign in again.",
          403: "Access denied.",
          409: "Already registered, already predicted or over locked.",
          422: "Please keep chat respectful.",
          429: "Too many requests. Try again shortly.",
        }[r.status] || "Service unavailable",
      ),
      { status: r.status },
    );
  return r.json();
}
