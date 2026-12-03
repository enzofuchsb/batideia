/* Service worker do BatIdeia: guarda os arquivos do app pra abrir sem internet.
   Ao mudar qualquer arquivo, aumente a VERSAO pra forçar a atualização. */
const VERSAO = "batideia-v2";
const ARQUIVOS = [
  "./", "index.html", "style.css", "app.js", "manifest.webmanifest",
  "fonts/PixelifySans.woff2",
  "assets/bat.svg", "assets/bat-bravo.svg", "assets/bat-comendo.svg", "assets/bat-dormindo.svg",
  "assets/bat-triste.svg", "assets/coco.svg", "assets/osso.svg", "assets/quarto.svg",
  "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-512-maskable.png",
];

// Instalação: baixa e guarda tudo
self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

// Ativação: apaga caches de versões antigas
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(nomes => Promise.all(nomes.filter(n => n !== VERSAO).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

// Pedidos: responde do cache primeiro; se não tiver, busca na rede
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))
  );
});
