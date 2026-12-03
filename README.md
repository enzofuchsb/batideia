# 🦇 BatIdeia

> Um bichinho virtual que transforma suas ideias em lembretes.

**Jogue agora: [batideia.vercel.app](https://batideia.vercel.app)**

<img src="assets/sprites/bat-morcego.svg" width="160" alt="O morcego do BatIdeia">

Teve uma ideia? Dá pro morcego comer. Ele digere com calma, **1 hora por palavra**, e quando termina devolve a ideia como um lembrete, bem na hora de você lembrar dela.

## Como se joga

- 🍽️ **Alimente:** escolha o tipo (Estudo, Trabalho, Maluca ou Livre) e toque em ALIMENTAR. Ele digere até 3 ideias por vez. Cada tipo tem um efeito, mas 3 iguais seguidas deixam ele enjoado.
- ✅ **Resolva:** os lembretes prontos aparecem pelo quarto e na aba Lembretes. Resolveu? Limpe e ganhe moedas. Às vezes nasce um raro, dourado ou cósmico, que vale muito mais.
- 🪙 **Junte moedas:** limpando, vencendo minigames e entrando todo dia. Os dias seguidos rendem mais, e das 22h às 6h tudo vale em dobro.
- 🛋️ **Decore:** na Loja, compre itens pra parede, o teto e o chão do quarto.
- 🌟 **Evolua:** quanto mais ideias digeridas, mais ele cresce: Filhote → Morcego → Vampiro → Lenda. Cada fase libera itens novos.
- 💜 **Cuide dele:** largado, ele fica triste, depois doente e, por fim, foge, deixando um bilhete. Ele nunca morre e nada se perde: comida, limpeza, brincadeira ou remédio curam, e dá pra chamar ele de volta.
- 📖 **Colecione:** a aba Coleção guarda o álbum, as fases descobertas, as estatísticas e o backup.

Funciona offline, instala na tela inicial do celular e guarda tudo só no seu aparelho. Use **Coleção → Exportar backup** de vez em quando.

## Colocar o ícone na tela inicial

Instalado, o BatIdeia abre em tela cheia, como um app, e funciona sem internet.

**iPhone / iPad (Safari)**
1. Abra [batideia.vercel.app](https://batideia.vercel.app) no **Safari**. No iPhone, só o Safari instala apps da web.
2. Toque no botão **Compartilhar** (o quadrado com a seta pra cima), na barra de baixo.
3. Role a lista e toque em **Adicionar à Tela de Início**.
4. Confira o nome "BatIdeia" e toque em **Adicionar**, no canto de cima.
5. Abra pelo ícone do morcego que apareceu na tela inicial.

**Android (Chrome)**
1. Abra [batideia.vercel.app](https://batideia.vercel.app) no **Chrome**.
2. Toque no menu **⋮** (três pontinhos), no canto de cima.
3. Toque em **Instalar app**. Em alguns celulares aparece como **Adicionar à tela inicial**.
4. Confirme em **Instalar**.
5. O ícone do morcego aparece na tela inicial e na gaveta de apps.

> Os dados ficam no navegador onde você instalou. Trocou de celular ou de navegador? Use **Coleção → Exportar backup** no antigo e **Importar** no novo.

## Rodar

```bash
python -m http.server 8000
```

Abra http://localhost:8000.

- `?demo` abre com dados de exemplo.
- `?debug=1` mostra o botão **DEBUG**, com moedas, relógio (+1 h e +1 dia), fase, raridade do próximo lembrete, estado (triste, doente ou fugiu) e humor do sprite.
- Testes da lógica: `node testes/logica.test.js`