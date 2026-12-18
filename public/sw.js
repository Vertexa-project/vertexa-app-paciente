// Vertexa · service worker mínimo (Quadro #3297). Não guarda telas nem dados em cache: as páginas
// vêm sempre da rede. Sem internet, a abertura pelo ícone mostra um aviso em vez da tela do navegador.
const OFFLINE_HTML = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Vertexa</title></head>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#121212;color:#fff;font-family:system-ui,sans-serif;text-align:center;padding:24px">
<div><img src="/icon-192.png" alt="" width="72" height="72" style="border-radius:16px"><h1 style="font-size:20px">Sem internet</h1><p style="color:#aaa">Confira a conexão e tente de novo.</p>
<button onclick="location.reload()" style="margin-top:12px;padding:12px 20px;border:0;border-radius:12px;background:#FF4D1F;color:#fff;font-weight:600;font-size:16px">Tentar de novo</button></div></body></html>`;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(
      () => new Response(OFFLINE_HTML, { headers: { "Content-Type": "text/html; charset=utf-8" } }),
    ),
  );
});
