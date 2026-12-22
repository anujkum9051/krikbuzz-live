self.addEventListener("push", (event) => {
  event.waitUntil(
    self.registration.showNotification("Wicket! • Krikbuzz Live", {
      body: "A batter is out. Open the match for the updated score.",
      icon: "/icon.svg",
      tag: "krikbuzz-wicket",
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const tabs = await self.clients.matchAll({ type: "window" });
      if (tabs.length) return tabs[0].focus();
      return self.clients.openWindow("/");
    })(),
  );
});
const cacheName = "krikbuzz-shell-1";
self.addEventListener("install", (e) =>
  e.waitUntil(
    (async () => {
      const c = await caches.open(cacheName);
      const r = await fetch("/", { cache: "reload" });
      const html = await r.clone().text();
      await c.addAll([
        "/icon.svg",
        "/manifest.webmanifest",
        ...Array.from(html.matchAll(/"(\/assets\/[^"]+)"/g), (m) => m[1]),
      ]);
      await c.put("/", r);
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (
    u.origin !== location.origin ||
    !/^\/(assets\/|$|icon.svg|manifest.webmanifest)/.test(u.pathname) ||
    e.request.method !== "GET"
  )
    return;
  e.respondWith(
    fetch(e.request)
      .then(async (r) => {
        if (r.ok)
          await (await caches.open(cacheName)).put(e.request, r.clone());
        return r;
      })
      .catch(() => caches.match(e.request, { ignoreVary: true })),
  );
});
