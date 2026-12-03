# 🦇 BatIdeia

> Um bichinho virtual que transforma suas ideias em lembretes.

<img src="assets/bat.svg" width="160" alt="O morcego do BatIdeia">

Teve uma ideia? Dá pro morcego comer. Ele digere com calma, **1 hora por palavra**, e quando termina devolve a ideia como um lembrete, bem na hora de você lembrar dela.

## Como se joga

- 🍽️ **Alimente:** escreva a ideia e toque em ALIMENTAR. Ele digere até 3 ideias por vez.
- ✅ **Resolva:** os lembretes prontos aparecem pelo quarto e na aba Lembretes. Fez o que tinha pra fazer? Limpe.
- 😠 **Cuide dele:** se os lembretes se acumulam ou ficam esquecidos por dias, o morcego fica **bravo**. As barras de Fome, Humor e Limpeza mostram como ele está.
- 🎮 **Jogue:** três minigames. Ganhar adianta a digestão em até 60 min.

Funciona offline, instala na tela inicial do celular e guarda tudo só no seu aparelho.

## Rodar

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
