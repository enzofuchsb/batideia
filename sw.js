/* Service worker do BatIdeia: guarda os arquivos do app pra abrir sem internet.
   Ao mudar qualquer arquivo, aumente a VERSAO pra forçar a atualização. */
const VERSAO = "batideia-v5";
const ARQUIVOS = [
  "./", "index.html", "style.css", "app.js", "manifest.webmanifest",
  "fonts/PixelifySans.woff2",
  "assets/cenario/quarto.svg",
  "assets/sprites/bat-filhote.svg",
  "assets/sprites/bat-lenda.svg",
  "assets/sprites/bat-morcego-comendo.svg",
  "assets/sprites/bat-morcego-doente.svg",
  "assets/sprites/bat-morcego-dormindo.svg",
  "assets/sprites/bat-morcego-triste.svg",
  "assets/sprites/bat-morcego.svg",
  "assets/sprites/bat-vampiro.svg",
  "assets/sprites/coco-comum.svg",
  "assets/sprites/coco-cosmico.svg",
  "assets/sprites/coco-dourado.svg",
  "assets/sprites/coco-estudo.svg",
  "assets/sprites/coco-fedido.svg",
  "assets/sprites/coco-maluca.svg",
  "assets/sprites/coco-trabalho.svg",
  "assets/sprites/icone-cadeado.svg",
  "assets/sprites/icone-coracao.svg",
  "assets/sprites/icone-estrela.svg",
  "assets/sprites/icone-gota.svg",
  "assets/sprites/icone-lua.svg",
  "assets/sprites/icone-moeda.svg",
  "assets/sprites/icone-sequencia.svg",
  "assets/sprites/item-abajur.svg",
  "assets/sprites/item-bola-disco.svg",
  "assets/sprites/item-planta.svg",
  "assets/sprites/item-poleiro.svg",
  "assets/sprites/item-quadro.svg",
  "assets/sprites/item-remedio.svg",
  "assets/sprites/item-sofa-caixao.svg",
  "assets/sprites/item-trofeu.svg",
  "assets/sprites/item-vela.svg",
  "assets/sprites/osso.svg",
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
