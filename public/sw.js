/* Network-only for every business request. Only this public offline document is cached. */
const CACHE = "syspro-public-offline-v1";
const OFFLINE = "/offline.html";
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const response = await fetch(OFFLINE, { cache: "reload", credentials: "omit", redirect: "error" });
    if (!response.ok || !response.headers.get("content-type")?.includes("text/html")) throw new Error("Offline document unavailable");
    const cache = await caches.open(CACHE);
    await cache.put(OFFLINE, response);
  })());
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith("syspro-public-offline-") && key !== CACHE) await caches.delete(key);
    }
  })());
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || request.mode !== "navigate" || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    try { return await fetch(request, {cache:"no-store"}); }
    catch {
      const cached = await (await caches.open(CACHE)).match(OFFLINE);
      return cached || new Response("Sem conexão. Tente novamente quando a rede voltar.", {status:503,headers:{"Content-Type":"text/plain; charset=utf-8","Cache-Control":"no-store"}});
    }
  })());
});
