# 🦇 BatIdeia

> Um bichinho virtual que transforma suas ideias em lembretes.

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

## Rodar

```bash
python -m http.server 8000
```

Abra http://localhost:8000.

- `?demo` abre com dados de exemplo.
- `?debug=1` mostra o botão **DEBUG**, com moedas, relógio (+1 h e +1 dia), fase, raridade do próximo lembrete, estado (triste, doente ou fugiu) e humor do sprite.
- Testes da lógica: `node testes/logica.test.js`

## Publicar

- **GitHub Pages:** *Settings → Pages → Deploy from a branch → `main` / (root)*.
- **Vercel:** importe o repositório com *Framework: Other*, sem comando de build.

Ao mudar qualquer arquivo, aumente `VERSAO` em `sw.js` pra que os celulares baixem a versão nova.
