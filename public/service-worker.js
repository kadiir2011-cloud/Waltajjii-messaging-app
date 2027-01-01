"use strict";
const CACHE_NAME = "waltajjii-shell-v2";
const OFFLINE_URL = "/offline.html";
const SHELL_URLS = [OFFLINE_URL, "/phase245-248-next-generation-ux.css", "/phase245-248-next-generation-ux.js"];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(SHELL_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith("waltajjii-shell-") && key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

// Only public app-shell navigation and same-origin script/style assets are cached.
// API, Socket.IO, authenticated media, uploads and all private application data stay network-only.
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const privatePath = /^\/(api|socket\.io|uploads|media)(\/|$)/i.test(url.pathname);
  if (privatePath) return;

  if (request.mode === "navigate") {
    // Only navigation requests receive an offline fallback; cached public shell is preferred.
    event.respondWith(
      fetch(request).then(response => {
        if (response && response.ok && (url.pathname === "/" || url.pathname === "/index.html")) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy)).catch(() => {});
        }
        return response;
      }).catch(async () => {
        const cachedPage = await caches.match(request) || await caches.match("/");
        if (cachedPage) return cachedPage;
        const offline = await caches.match(OFFLINE_URL);
        return offline || new Response("You are offline. Reconnect to use Waltajjii.", {
          status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" }
        });
      })
    );
    return;
  }

  // Cache only public same-origin JavaScript and CSS. No images, media or API payloads.
  if (request.destination === "script" || request.destination === "style") {
    event.respondWith(
      fetch(request).then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy)).catch(() => {});
        }
        return response;
      }).catch(async () => {
        const cached = await caches.match(request);
        return cached || new Response("", { status: 503, statusText: "Offline asset unavailable" });
      })
    );
  }
});
