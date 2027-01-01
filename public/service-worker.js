"use strict";
const CACHE_NAME = "waltajjii-shell-v3";
const OFFLINE_URL = "/offline.html";
const SHELL_URLS = [
  OFFLINE_URL,
  "/phase245-248-next-generation-ux.css",
  "/phase245-248-next-generation-ux.js"
];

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
      .then(keys => Promise.all(
        keys.filter(key => key.startsWith("waltajjii-shell-") && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

// Only navigation requests receive an offline fallback. Preserve the established navigation-only behavior.
// Authenticated APIs, Socket.IO, uploads, media, and all other requests remain network-only.
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  if (request.mode !== "navigate") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const privatePath = /^\/(api|socket\.io|uploads|media)(\/|$)/i.test(url.pathname);
  if (privatePath) return;

  event.respondWith(
    fetch(request).catch(async () => {
      const cachedPage = await caches.match(request);
      if (cachedPage) return cachedPage;
      const offline = await caches.match(OFFLINE_URL);
      return offline || new Response("You are offline. Reconnect to use Waltajjii.", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8" }
      });
    })
  );
});
