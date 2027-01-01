/* CyberSuite service worker — stronger offline shell + static tool assets */
var CACHE = "cybersuite-shell-v12";
var SHELL = [
  "/static/css/style.css",
  "/static/css/theme-subguard.css",
  "/static/css/theme-spacexsi.css",
  "/static/css/app-features.css",
  "/static/css/app-mobile.css",
  "/static/js/main.js",
  "/static/js/toasts.js",
  "/static/js/tools-catalog.js",
  "/static/js/tools-help.js",
  "/static/js/app-features.js",
  "/static/js/waves.js",
  "/static/js/stars.js",
  "/static/manifest.webmanifest",
  "/static/icons/icon-192.png",
  "/static/icons/icon-512.png",
  "/static/icons/icon-512-maskable.png",
  "/static/favicon.ico",
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(SHELL).catch(function () {
        /* ignore individual failures */
      });
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.map(function (k) {
          if (k !== CACHE) return caches.delete(k);
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Cache-first for static assets
  if (url.pathname.indexOf("/static/") === 0) {
    event.respondWith(
      caches.match(req).then(function (cached) {
        var fetchPromise = fetch(req)
          .then(function (res) {
            if (res && res.ok) {
              var clone = res.clone();
              caches.open(CACHE).then(function (c) {
                c.put(req, clone);
              });
            }
            return res;
          })
          .catch(function () {
            return cached;
          });
        return cached || fetchPromise;
      })
    );
    return;
  }

  // Network-first for app pages; fall back to cache for offline shell
  if (req.mode === "navigate" || (req.headers.get("accept") || "").indexOf("text/html") !== -1) {
    event.respondWith(
      fetch(req)
        .then(function (res) {
          if (res && res.ok) {
            var clone = res.clone();
            caches.open(CACHE).then(function (c) {
              c.put(req, clone);
            });
          }
          return res;
        })
        .catch(function () {
          return caches.match(req).then(function (cached) {
            return (
              cached ||
              caches.match("/") ||
              new Response(
                "<!DOCTYPE html><html><body style='font-family:system-ui;padding:2rem'>" +
                  "<h1>Offline</h1><p>CyberSuite shell is offline. Local tools need a prior visit to this page.</p>" +
                  "</body></html>",
                { headers: { "Content-Type": "text/html; charset=utf-8" } }
              )
            );
          });
        })
    );
  }
});
