# 🦇 BatIdeia

Tamagotchi em pixel art: um morcego que **come ideias** e faz **cocô de lembretes**.
PWA feito com HTML, CSS e JavaScript puros, sem framework e sem build. Os dados ficam salvos só no aparelho (localStorage).

## Como funciona
- Escreva uma ideia e toque em **ALIMENTAR**. São 3 barrigas, então até 3 ideias digerem ao mesmo tempo.
- A digestão leva **1 hora por palavra** (máx. 60). No fim, a ideia vira um cocô (lembrete).
- Tudo é calculado com timestamps, então a digestão continua com o app fechado.
- Na aba **Jogos**, vencer um minigame adianta até 60 min da ideia mais atrasada (cada jogo descansa 20 min).
- Use ⚙ (Configurações) para **exportar/importar** um backup `.json`.

## Rodar no computador
O service worker só funciona via `http://`, então não dá pra abrir com duplo clique. Rode um servidor local:

```bash
python -m http.server 8000
# ou: npx serve .
```
Abra http://localhost:8000. Dicas:
- `http://localhost:8000/?demo` preenche o app com dados de exemplo.
- No console do navegador, `adiantarRelogio(5)` adianta o relógio do jogo em 5 horas.
- No DevTools, use o modo celular (390×844).

## Testes
```bash
node testes/logica.test.js
```
Testam a digestão (inclusive o relógio adiantado), as barrigas, a limpeza, o humor e o bônus dos jogos.

## Publicar
**GitHub Pages:** suba o repositório no GitHub → *Settings → Pages* → *Deploy from a branch* → `main` / `(root)`. Em ~1 min o app fica em `https://SEU-USUARIO.github.io/NOME-DO-REPO/`.

**Vercel:** em vercel.com, *Add New → Project*, importe o repositório e use *Framework: Other*, sem comando de build. Ou rode `npx vercel` na pasta.

Os dois servem em HTTPS, que a instalação como app exige. No celular: Android/Chrome → menu → *Instalar app*; iPhone/Safari → Compartilhar → *Adicionar à Tela de Início*.

> Ao mudar algum arquivo, aumente `VERSAO` em `sw.js` pra que os celulares baixem a versão nova.

## Arquivos
| Arquivo | O quê |
|---|---|
| `index.html` | Estrutura das 3 telas, navbar e configurações |
| `style.css` | Visual pixel art (cantos em degrau, cores) |
| `app.js` | Regras, telas e minigames |
| `sw.js` | Cache offline |
| `manifest.webmanifest`, `icons/` | Instalação na tela inicial |
| `fonts/` | Pixelify Sans hospedada localmente (funciona offline) |
| `assets/` | Sprites SVG: quarto, morcego (uma expressão por arquivo), cocô, osso |
| `gerador-pixel-art.py` | Gerador original do pixel art (morcego, quarto, cocô) |
| `ferramentas/gerar-sprites.py` | Gera as expressões do morcego, `coco.svg`, `osso.svg` e os ícones PNG a partir do gerador |
