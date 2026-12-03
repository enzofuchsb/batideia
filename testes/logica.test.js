// Testes da lógica do BatIdeia (sem navegador). Rode: node testes/logica.test.js
const assert = require("assert");
const L = require("../app.js");
const { HORA, MINUTO } = L;
let ok = 0;
function teste(nome, fn) { fn(); ok++; console.log("✓", nome); }

const T0 = Date.UTC(2026, 0, 1, 12);

teste("conta palavras", () => {
  assert.strictEqual(L.contarPalavras("  ligar   pro cliente "), 3);
  assert.strictEqual(L.contarPalavras(""), 0);
});

teste("digestão = 1 hora por palavra", () => {
  const e = L.estadoNovo(T0);
  L.alimentar(e, "ligar pro cliente", T0);
  assert.strictEqual(e.ideias[0].fim - T0, 3 * HORA);
  L.processarDigestao(e, T0 + 3 * HORA - 1);
  assert.strictEqual(e.lembretes.length, 0, "ainda digerindo 1 ms antes");
  L.processarDigestao(e, T0 + 3 * HORA);
  assert.strictEqual(e.lembretes.length, 1);
  assert.strictEqual(e.ideias.length, 0);
});

teste("adiantar o relógio com app fechado: cocô nasce na hora certa", () => {
  const e = L.estadoNovo(T0);
  L.alimentar(e, "uma", T0);
  L.alimentar(e, "duas palavras", T0);
  L.processarDigestao(e, T0 + 30 * HORA); // "abriu o app" 30 h depois
  assert.strictEqual(e.lembretes.length, 2);
  assert.strictEqual(e.lembretes[0].criadoEm, T0 + HORA);
  assert.strictEqual(e.lembretes[1].criadoEm, T0 + 2 * HORA);
  assert.ok(L.estaFedendo(e.lembretes[0], T0 + 30 * HORA), "passou de 24 h = fedendo");
});

teste("3 barrigas: a quarta ideia é recusada", () => {
  const e = L.estadoNovo(T0);
  for (const t of ["a", "b", "c"]) assert.ok(L.alimentar(e, t, T0));
  assert.strictEqual(L.alimentar(e, "d", T0), false);
});

teste("máximo de 60 palavras", () => {
  const e = L.estadoNovo(T0);
  assert.ok(L.podeAlimentar(e, Array(60).fill("x").join(" ")));
  assert.ok(!L.podeAlimentar(e, Array(61).fill("x").join(" ")));
  assert.ok(!L.podeAlimentar(e, "   "));
});

teste("limpeza = 100 - 20 por cocô, mínimo 0", () => {
  const e = L.estadoNovo(T0);
  e.lembretes = Array.from({ length: 2 }, (_, i) => ({ id: "" + i, texto: "x", criadoEm: T0 }));
  assert.strictEqual(L.calcularLimpeza(e), 60);
  e.lembretes = Array.from({ length: 7 }, (_, i) => ({ id: "" + i, texto: "x", criadoEm: T0 }));
  assert.strictEqual(L.calcularLimpeza(e), 0);
});

teste("bravo com 3 cocôs ou um parado há mais de 48 h", () => {
  const e = L.estadoNovo(T0);
  e.lembretes = [{ id: "a", texto: "x", criadoEm: T0 }];
  assert.ok(!L.estaBravo(e, T0 + 47 * HORA));
  assert.ok(L.estaBravo(e, T0 + 49 * HORA));
  e.lembretes = ["a", "b", "c"].map(id => ({ id, texto: "x", criadoEm: T0 }));
  assert.ok(L.estaBravo(e, T0));
  assert.ok(L.calcularHumor(e, T0) <= 15);
});

teste("fome sobe com o tempo e cai ao comer", () => {
  const e = L.estadoNovo(T0);
  e.ultimaRefeicao = T0;
  assert.strictEqual(L.calcularFome(e, T0 + 5 * HORA), 40);
  L.alimentar(e, "oi", T0 + 5 * HORA);
  assert.strictEqual(L.calcularFome(e, T0 + 5 * HORA), 5);
});

teste("vitória adianta até 60 min da ideia mais atrasada", () => {
  const e = L.estadoNovo(T0);
  L.alimentar(e, "a b", T0);         // termina em 2 h
  L.alimentar(e, "a b c d e", T0);   // termina em 5 h (mais atrasada)
  assert.strictEqual(L.aplicarBonus(e, T0), 60 * MINUTO);
  assert.strictEqual(e.ideias[1].fim, T0 + 4 * HORA);
  // faltando só 10 min, o bônus é de 10 min e o cocô sai na hora
  const f = L.estadoNovo(T0);
  L.alimentar(f, "a", T0);
  assert.strictEqual(L.aplicarBonus(f, T0 + 50 * MINUTO), 10 * MINUTO);
  assert.strictEqual(f.lembretes.length, 1);
});

teste("formato de duração", () => {
  assert.strictEqual(L.formatarDuracao(2 * HORA + 10 * MINUTO), "2h 10m");
  assert.strictEqual(L.formatarDuracao(90 * 1000), "1m 30s");
  assert.strictEqual(L.formatarDuracao(26 * HORA), "1d 2h");
});

/* ---------- Etapa 1: tipos de ideia ---------- */

teste("o cocô herda o tipo da ideia", () => {
  const e = L.estadoNovo(T0);
  L.alimentar(e, "estudar", T0, "estudo");
  L.alimentar(e, "planilha", T0, "trabalho");
  L.alimentar(e, "semtipo", T0);
  L.processarDigestao(e, T0 + HORA);
  assert.deepStrictEqual(e.lembretes.map(l => l.tipo), ["estudo", "trabalho", "livre"]);
});

teste("tipo inválido vira Livre", () => {
  const e = L.estadoNovo(T0);
  L.alimentar(e, "x", T0, "inventado");
  assert.strictEqual(e.ideias[0].tipo, "livre");
});

teste("Estudo dá Humor +15 (por algumas horas)", () => {
  const a = L.estadoNovo(T0), b = L.estadoNovo(T0);
  a.ultimaRefeicao = b.ultimaRefeicao = T0 - 10 * HORA; // com fome, pro humor não bater em 100
  L.alimentar(a, "x", T0, "livre");
  L.alimentar(b, "x", T0, "estudo");
  assert.strictEqual(L.calcularHumor(b, T0) - L.calcularHumor(a, T0), 15);
  const depois = T0 + L.REGRAS.efeitoHumorMs;
  assert.strictEqual(L.calcularHumor(b, depois), L.calcularHumor(a, depois), "o efeito acaba");
});

teste("3 ideias seguidas do mesmo tipo: enjoa (Humor -10)", () => {
  const a = L.estadoNovo(T0), b = L.estadoNovo(T0);
  a.ultimaRefeicao = b.ultimaRefeicao = T0 - 10 * HORA;
  ["trabalho", "trabalho", "maluca"].forEach(tp => L.alimentar(a, "x", T0, tp));
  assert.strictEqual(L.alimentar(b, "x", T0, "trabalho").enjoou, false);
  assert.strictEqual(L.alimentar(b, "x", T0, "trabalho").enjoou, false);
  assert.strictEqual(L.alimentar(b, "x", T0, "trabalho").enjoou, true);
  assert.strictEqual(L.calcularHumor(b, T0) - L.calcularHumor(a, T0), -10);
});

teste("tipos misturados ou Livre não enjoam", () => {
  const e = L.estadoNovo(T0);
  L.alimentar(e, "a", T0, "maluca");
  L.alimentar(e, "b", T0, "estudo");
  assert.strictEqual(L.alimentar(e, "c", T0, "maluca").enjoou, false);
  const f = L.estadoNovo(T0);
  ["a", "b"].forEach(x => L.alimentar(f, x, T0, "livre"));
  assert.strictEqual(L.alimentar(f, "c", T0, "livre").enjoou, false);
});

teste("migração da v1 preserva tudo e preenche o tipo", () => {
  const v1 = {
    versao: 1,
    ideias: [{ id: "i1", texto: "ideia velha", palavras: 2, inicio: T0, fim: T0 + 2 * HORA }],
    lembretes: [{ id: "l1", texto: "lembrete velho", criadoEm: T0 - HORA }],
    ultimaRefeicao: T0 - HORA,
    descanso: { osso: 5, caca: 0, memoria: 0 },
  };
  const m = L.migrar(JSON.parse(JSON.stringify(v1)));
  assert.strictEqual(m.versao, L.VERSAO_ESQUEMA);
  assert.strictEqual(m.ideias[0].fim, T0 + 2 * HORA);
  assert.strictEqual(m.ideias[0].tipo, "livre");
  assert.strictEqual(m.lembretes[0].texto, "lembrete velho");
  assert.strictEqual(m.lembretes[0].tipo, "livre");
  assert.strictEqual(m.descanso.osso, 5);
  assert.deepStrictEqual(m.efeitosHumor, []);
});

/* ---------- Etapa 2: raridade, fedido, moedas, entrada diária ---------- */
const sempre = n => () => n;            // "sorte" fixa pros testes
const DIA = 24 * HORA;
const MEIO_DIA = new Date(2026, 0, 10, 12).getTime(); // 12h local: fora do modo noturno
const MEIA_NOITE = new Date(2026, 0, 10, 23).getTime(); // 23h local: modo noturno

teste("sorteio de raridade: chances normais e de Maluca", () => {
  assert.strictEqual(L.sortearRaridade("livre", sempre(0.005)), "cosmico");
  assert.strictEqual(L.sortearRaridade("livre", sempre(0.05)), "dourado");
  assert.strictEqual(L.sortearRaridade("livre", sempre(0.07)), "comum");
  assert.strictEqual(L.sortearRaridade("maluca", sempre(0.025)), "cosmico");
  assert.strictEqual(L.sortearRaridade("maluca", sempre(0.17)), "dourado");
  assert.strictEqual(L.sortearRaridade("maluca", sempre(0.19)), "comum");
});

teste("chances batem na média (10 mil sorteios)", () => {
  const contar = tipo => { const c = { comum: 0, dourado: 0, cosmico: 0 };
    for (let i = 0; i < 10000; i++) c[L.sortearRaridade(tipo)]++; return c; };
  const n = contar("estudo"), m = contar("maluca");
  assert.ok(n.dourado > 350 && n.dourado < 650, "dourado ~5%: " + n.dourado);
  assert.ok(m.dourado > 1250 && m.dourado < 1750, "maluca dourado ~15%: " + m.dourado);
  assert.ok(m.cosmico > 180 && m.cosmico < 420, "maluca cósmico ~3%: " + m.cosmico);
});

teste("o cocô nasce com raridade sorteada", () => {
  const e = L.estadoNovo(T0);
  L.alimentar(e, "x", T0, "estudo");
  L.processarDigestao(e, T0 + HORA, sempre(0.001));
  assert.strictEqual(e.lembretes[0].raridade, "cosmico");
});

teste("moedas ao limpar: comum 5, dourado 50, cósmico 100, Trabalho ×1,2", () => {
  const c = (raridade, tipo = "livre") => L.moedasDoCoco({ raridade, tipo }, MEIO_DIA);
  assert.strictEqual(c("comum"), 5);
  assert.strictEqual(c("dourado"), 50);
  assert.strictEqual(c("cosmico"), 100);
  assert.strictEqual(c("comum", "trabalho"), 6);
  assert.strictEqual(c("dourado", "trabalho"), 60);
});

teste("modo noturno (22h–6h) dobra os ganhos", () => {
  assert.ok(L.ehNoturno(MEIA_NOITE));
  assert.ok(L.ehNoturno(new Date(2026, 0, 10, 5, 59).getTime()));
  assert.ok(!L.ehNoturno(new Date(2026, 0, 10, 6).getTime()));
  assert.ok(!L.ehNoturno(new Date(2026, 0, 10, 21, 59).getTime()));
  assert.strictEqual(L.moedasDoCoco({ raridade: "comum", tipo: "livre" }, MEIA_NOITE), 10);
  assert.strictEqual(L.moedasVitoria(1, MEIA_NOITE), 60);
});

teste("limpar paga e soma no total", () => {
  const e = L.estadoNovo(T0);
  e.lembretes = [{ id: "a", texto: "x", tipo: "livre", raridade: "dourado", criadoEm: MEIO_DIA }];
  assert.strictEqual(L.limparCoco(e, "a", MEIO_DIA), 50);
  assert.strictEqual(e.moedas, 50);
  assert.strictEqual(e.moedasTotal, 50);
  assert.strictEqual(e.lembretes.length, 0);
  assert.strictEqual(L.limparCoco(e, "nao-existe", MEIO_DIA), null);
});

teste("vitória dá 10 a 30 moedas conforme o desempenho", () => {
  assert.strictEqual(L.moedasVitoria(0, MEIO_DIA), 10);
  assert.strictEqual(L.moedasVitoria(0.5, MEIO_DIA), 20);
  assert.strictEqual(L.moedasVitoria(1, MEIO_DIA), 30);
  assert.strictEqual(L.moedasVitoria(5, MEIO_DIA), 30, "não passa de 30");
});

teste("cocô fedido (48 h+) suja e entristece mais", () => {
  const e = L.estadoNovo(MEIO_DIA);
  e.lembretes = [{ id: "a", texto: "x", tipo: "livre", raridade: "comum", criadoEm: MEIO_DIA }];
  assert.ok(!L.estaFedido(e.lembretes[0], MEIO_DIA + 47 * HORA));
  assert.ok(L.estaFedido(e.lembretes[0], MEIO_DIA + 49 * HORA));
  assert.strictEqual(L.calcularLimpeza(e, MEIO_DIA + 47 * HORA), 80);
  assert.strictEqual(L.calcularLimpeza(e, MEIO_DIA + 49 * HORA), 60);
});

teste("entrada diária: 10, 15, 20… até 60, uma vez por dia", () => {
  const e = L.estadoNovo(MEIO_DIA);
  assert.deepStrictEqual(L.entradaDiaria(e, MEIO_DIA), { ganho: 10, dias: 1 });
  assert.strictEqual(L.entradaDiaria(e, MEIO_DIA + HORA), null, "mesmo dia não paga de novo");
  assert.deepStrictEqual(L.entradaDiaria(e, MEIO_DIA + DIA), { ganho: 15, dias: 2 });
  for (let d = 2; d < 15; d++) L.entradaDiaria(e, MEIO_DIA + d * DIA);
  assert.strictEqual(L.entradaDiaria(e, MEIO_DIA + 15 * DIA).ganho, 60, "teto de 60");
  assert.strictEqual(e.sequencia.maior, 16);
});

teste("pulou um dia: a sequência zera (volta pra 1)", () => {
  const e = L.estadoNovo(MEIO_DIA);
  L.entradaDiaria(e, MEIO_DIA);
  L.entradaDiaria(e, MEIO_DIA + DIA);
  assert.deepStrictEqual(L.entradaDiaria(e, MEIO_DIA + 3 * DIA), { ganho: 10, dias: 1 });
  assert.strictEqual(e.sequencia.maior, 2);
});

teste("entrada diária no modo noturno vale dobrado", () => {
  const e = L.estadoNovo(MEIA_NOITE);
  assert.strictEqual(L.entradaDiaria(e, MEIA_NOITE).ganho, 20);
});

teste("migração preenche moedas, raridade e sequência sem perder nada", () => {
  const v2 = {
    versao: 2, ideias: [], efeitosHumor: [], ultimosTipos: ["estudo"],
    lembretes: [{ id: "l1", texto: "antigo", tipo: "estudo", criadoEm: T0 }],
    ultimaRefeicao: T0, descanso: { osso: 0, caca: 0, memoria: 0 },
  };
  const m = L.migrar(v2);
  assert.strictEqual(m.versao, L.VERSAO_ESQUEMA);
  assert.strictEqual(m.lembretes[0].raridade, "comum");
  assert.strictEqual(m.lembretes[0].tipo, "estudo");
  assert.strictEqual(m.moedas, 0);
  assert.deepStrictEqual(m.ultimosTipos, ["estudo"]);
  assert.strictEqual(m.sequencia.atual, 0);
});

/* ---------- Etapa 3: loja e quarto ---------- */
const comMoedas = (n, digeridas = 0) => { const e = L.estadoNovo(T0); e.moedas = n; e.totalDigeridas = digeridas; return e; };

teste("fases pelo total de ideias digeridas", () => {
  assert.strictEqual(L.faseAtual(comMoedas(0, 0)).id, "filhote");
  assert.strictEqual(L.faseAtual(comMoedas(0, 4)).id, "filhote");
  assert.strictEqual(L.faseAtual(comMoedas(0, 5)).id, "morcego");
  assert.strictEqual(L.faseAtual(comMoedas(0, 25)).id, "vampiro");
  assert.strictEqual(L.faseAtual(comMoedas(0, 75)).id, "lenda");
});

teste("digerir conta no total", () => {
  const e = L.estadoNovo(T0);
  L.alimentar(e, "a", T0); L.alimentar(e, "b", T0);
  L.processarDigestao(e, T0 + HORA);
  assert.strictEqual(e.totalDigeridas, 2);
});

teste("comprar: desconta, bloqueia por fase, sem dinheiro e repetido", () => {
  const e = comMoedas(100);
  assert.strictEqual(L.comprar(e, "vela"), "ok");
  assert.strictEqual(e.moedas, 80);
  assert.deepStrictEqual(e.itensComprados, ["vela"]);
  assert.strictEqual(L.comprar(e, "vela"), "ja-tem");
  assert.strictEqual(L.comprar(e, "quadro"), "fase", "quadro é da fase Morcego");
  assert.strictEqual(e.moedas, 80, "não cobrou o bloqueado");
  e.moedas = 10;
  assert.strictEqual(L.comprar(e, "planta"), "moedas");
  e.totalDigeridas = 5;
  e.moedas = 60;
  assert.strictEqual(L.comprar(e, "quadro"), "ok", "liberou na fase Morcego");
});

teste("remédio é consumível: dá pra comprar vários", () => {
  const e = comMoedas(90);
  L.comprar(e, "remedio"); L.comprar(e, "remedio");
  assert.strictEqual(e.remedios, 2);
  assert.strictEqual(e.moedas, 30);
  assert.deepStrictEqual(e.itensComprados, [], "não vira decoração");
});

teste("colocar: um item por slot, no lugar certo, trocável", () => {
  const e = comMoedas(500, 30);
  ["vela", "planta", "quadro", "poleiro", "bola-disco"].forEach(id => L.comprar(e, id));
  assert.ok(L.colocar(e, "vela", "chao1"));
  assert.ok(!L.colocar(e, "vela", "parede"), "vela não vai na parede");
  assert.ok(!L.colocar(e, "abajur", "chao2"), "não comprou o abajur");
  assert.ok(L.colocar(e, "planta", "chao1"), "troca a vela pela planta");
  assert.strictEqual(e.itensNoQuarto.chao1, "planta");
  assert.ok(L.colocar(e, "planta", "chao2"), "mudar de chão");
  assert.strictEqual(e.itensNoQuarto.chao1, null, "saiu do chão 1");
  assert.ok(L.colocar(e, "poleiro", "teto"));
  assert.ok(L.colocar(e, "bola-disco", "teto"));
  assert.strictEqual(e.itensNoQuarto.teto, "bola-disco");
  assert.deepStrictEqual(L.slotsDoItem("sofa-caixao"), ["chao1", "chao2"]);
  L.retirar(e, "teto");
  assert.strictEqual(e.itensNoQuarto.teto, null);
});

teste("todo item tem sprite e posição de slot", () => {
  for (const id of Object.keys(L.ITENS)) assert.ok(L.TAMANHO_ITEM[id], "tamanho de " + id);
  for (const slot of Object.keys(L.SLOTS)) assert.ok(L.POSICAO_SLOT[slot], "posição de " + slot);
});

teste("migração para v4 cria loja vazia e conta os cocôs já existentes", () => {
  const v3 = {
    versao: 3, ideias: [], efeitosHumor: [], ultimosTipos: [], moedas: 40, moedasTotal: 90,
    sequencia: { atual: 2, maior: 4, ultimoDia: "2026-01-01" },
    lembretes: [{ id: "a", texto: "x", tipo: "livre", raridade: "comum", criadoEm: T0 }],
    ultimaRefeicao: T0, descanso: { osso: 0, caca: 0, memoria: 0 },
  };
  const m = L.migrar(v3);
  assert.strictEqual(m.moedas, 40);
  assert.strictEqual(m.sequencia.maior, 4);
  assert.strictEqual(m.totalDigeridas, 1);
  assert.deepStrictEqual(m.itensComprados, []);
  assert.deepStrictEqual(m.itensNoQuarto, { parede: null, teto: null, chao1: null, chao2: null });
  assert.strictEqual(m.remedios, 0);
});

/* ---------- Etapa 4: evolução e humores do sprite ---------- */

teste("evolução: comemora uma vez ao passar de fase", () => {
  const e = L.estadoNovo(T0);
  assert.strictEqual(L.verificarEvolucao(e), null, "filhote não comemora");
  e.totalDigeridas = 5;
  assert.strictEqual(L.verificarEvolucao(e).id, "morcego");
  assert.strictEqual(L.verificarEvolucao(e), null, "só uma vez");
  e.totalDigeridas = 80; // pulou direto de Morcego pra Lenda
  assert.strictEqual(L.verificarEvolucao(e).id, "lenda");
});

teste("evolui digerindo de verdade (4 -> 5 ideias)", () => {
  const e = L.estadoNovo(T0);
  e.totalDigeridas = 4;
  L.alimentar(e, "a", T0);
  L.processarDigestao(e, T0 + HORA);
  assert.strictEqual(L.verificarEvolucao(e).id, "morcego");
});

teste("cada fase libera seus itens", () => {
  assert.deepStrictEqual(L.itensDaFase("morcego"), ["quadro", "poleiro"]);
  assert.deepStrictEqual(L.itensDaFase("vampiro"), ["bola-disco", "sofa-caixao"]);
  assert.deepStrictEqual(L.itensDaFase("lenda"), ["trofeu"]);
});

teste("sprite: fase no feliz, bat-morcego-* nos outros humores", () => {
  assert.strictEqual(L.spriteMorcego("filhote", "feliz"), "bat-filhote");
  assert.strictEqual(L.spriteMorcego("vampiro", "feliz"), "bat-vampiro");
  assert.strictEqual(L.spriteMorcego("morcego", "dormindo"), "bat-morcego-dormindo");
  assert.strictEqual(L.spriteMorcego("lenda", "doente"), "bat-morcego-doente");
  assert.strictEqual(L.spriteMorcego("filhote", "comendo"), "bat-morcego-comendo");
});

teste("todos os sprites de fase e humor existem", () => {
  const fs = require("fs"), path = require("path");
  for (const f of L.FASES) for (const h of L.HUMORES) {
    const arq = path.join(__dirname, "..", "assets", "sprites", L.spriteMorcego(f.id, h) + ".svg");
    assert.ok(fs.existsSync(arq), "falta " + arq);
  }
});

teste("migração v5: quem já está numa fase não ganha comemoração atrasada", () => {
  const v4 = {
    versao: 4, ideias: [], lembretes: [], efeitosHumor: [], ultimosTipos: [], moedas: 0, moedasTotal: 0,
    sequencia: { atual: 0, maior: 0, ultimoDia: null }, ultimaRefeicao: T0,
    descanso: { osso: 0, caca: 0, memoria: 0 }, totalDigeridas: 30, itensComprados: [],
    itensNoQuarto: { parede: null, teto: null, chao1: null, chao2: null }, remedios: 0,
  };
  const m = L.migrar(v4);
  assert.strictEqual(m.faseVista, "vampiro");
  assert.strictEqual(L.verificarEvolucao(m), null);
});

/* ---------- Etapa 5: abandono ---------- */
// bicho largado: sem comer desde T0 (fome passa de 80 em 10 h), sem cocôs
const largado = () => { const e = L.estadoNovo(T0); e.ultimaRefeicao = T0; e.bicho.checado = T0; return e; };

teste("bem cuidado continua normal", () => {
  const e = L.estadoNovo(T0);
  e.ultimaRefeicao = T0; e.bicho.checado = T0;
  assert.strictEqual(L.atualizarBicho(e, T0 + 9 * HORA), "normal");
});

teste("fome > 80 por 12 h: triste (mesmo com o app fechado)", () => {
  const e = largado();
  // fome passa de 80 depois de 10 h; +12 h = 22 h
  assert.strictEqual(L.atualizarBicho(largado(), T0 + 21 * HORA), "normal");
  assert.strictEqual(L.atualizarBicho(e, T0 + 23 * HORA), "triste");
});

teste("triste por mais 24 h: doente; doente por mais 48 h: fugiu", () => {
  const e = largado();
  assert.strictEqual(L.atualizarBicho(e, T0 + 23 * HORA), "triste");
  assert.strictEqual(L.atualizarBicho(e, T0 + 46 * HORA), "triste");
  assert.strictEqual(L.atualizarBicho(e, T0 + 47 * HORA), "doente");
  assert.strictEqual(L.atualizarBicho(e, T0 + 94 * HORA), "doente");
  assert.strictEqual(L.atualizarBicho(e, T0 + 96 * HORA), "fugiu");
});

teste("abrir o app uma vez só dá o mesmo resultado que abrir toda hora", () => {
  const aos = largado(), deUmaVez = largado();
  for (let h = 1; h <= 100; h++) L.atualizarBicho(aos, T0 + h * HORA);
  L.atualizarBicho(deUmaVez, T0 + 100 * HORA);
  assert.strictEqual(aos.estadoBicho, deUmaVez.estadoBicho);
  assert.strictEqual(aos.bicho.desde, deUmaVez.bicho.desde);
});

teste("Limpeza 0 por 24 h: doente direto", () => {
  const e = L.estadoNovo(T0);
  e.bicho.checado = T0;
  e.lembretes = [1, 2, 3, 4, 5].map(i => ({ id: "c" + i, texto: "x", tipo: "livre", raridade: "comum", criadoEm: T0 }));
  e.ultimaRefeicao = T0 + 100 * HORA; // nunca com fome
  // (3+ cocôs deixam ele bravo, então em 12 h já fica triste; doente só com 24 h de sujeira)
  assert.notStrictEqual(L.atualizarBicho(e, T0 + 23 * HORA), "doente");
  assert.strictEqual(L.atualizarBicho(e, T0 + 25 * HORA), "doente", "24 h de Limpeza 0");
});

teste("cuidar cura triste e doente e zera os relógios", () => {
  const e = largado();
  L.atualizarBicho(e, T0 + 50 * HORA);
  assert.strictEqual(e.estadoBicho, "doente");
  assert.strictEqual(L.cuidar(e, T0 + 50 * HORA), true);
  assert.strictEqual(e.estadoBicho, "normal");
  assert.strictEqual(e.bicho.ruimDesde, null);
});

teste("doente não ganha moedas", () => {
  const e = L.estadoNovo(T0);
  e.estadoBicho = "doente";
  e.lembretes = [{ id: "a", texto: "x", tipo: "livre", raridade: "dourado", criadoEm: T0 }];
  assert.strictEqual(L.limparCoco(e, "a", T0), 0);
  assert.strictEqual(e.moedas, 0);
  assert.strictEqual(L.ganharMoedas(e, 30), 0);
});

teste("remédio: gasta um e cura; sem remédio ou saudável, não gasta", () => {
  const e = L.estadoNovo(T0);
  e.remedios = 1;
  assert.strictEqual(L.usarRemedio(e, T0), false, "saudável não precisa");
  e.estadoBicho = "doente";
  assert.strictEqual(L.usarRemedio(e, T0), true);
  assert.strictEqual(e.estadoBicho, "normal");
  assert.strictEqual(e.remedios, 0);
  e.estadoBicho = "doente";
  assert.strictEqual(L.usarRemedio(e, T0), false, "acabou o remédio");
});

teste("fugiu: cuidar não traz de volta; chamar de volta custa 50 ou um minigame", () => {
  const e = L.estadoNovo(T0);
  e.estadoBicho = "fugiu";
  e.moedas = 40;
  assert.strictEqual(L.cuidar(e, T0), false);
  assert.strictEqual(L.chamarDeVolta(e, T0, "moedas"), false, "não tem 50");
  e.moedas = 60;
  assert.ok(L.chamarDeVolta(e, T0, "moedas"));
  assert.strictEqual(e.moedas, 10);
  assert.strictEqual(e.estadoBicho, "normal");
  e.estadoBicho = "fugiu";
  assert.ok(L.chamarDeVolta(e, T0, "jogo"));
  assert.strictEqual(e.moedas, 10, "pelo jogo não cobra");
});

teste("fugido: ideias e cocôs continuam pelo timestamp", () => {
  const e = L.estadoNovo(T0);
  L.alimentar(e, "ideia", T0);
  e.estadoBicho = "fugiu";
  L.processarDigestao(e, T0 + HORA);
  assert.strictEqual(e.lembretes.length, 1);
  assert.strictEqual(L.atualizarBicho(e, T0 + 500 * HORA), "fugiu", "fugido não muda sozinho");
});

/* ---------- Etapa 6: coleção e backup ---------- */

teste("álbum: o cocô entra quando nasce (raro no lugar da cor do tipo)", () => {
  const e = L.estadoNovo(T0);
  L.alimentar(e, "a", T0, "estudo");
  L.alimentar(e, "b", T0, "maluca");
  L.processarDigestao(e, T0 + HORA, (() => { const s = [0.99, 0.10]; return () => s.shift(); })());
  assert.deepStrictEqual(e.colecao.cocos.sort(), ["coco-dourado", "coco-estudo"]);
});

teste("álbum: fedido entra quando o cocô fede; limpar conta na estatística", () => {
  const e = L.estadoNovo(T0);
  e.lembretes = [{ id: "a", texto: "x", tipo: "livre", raridade: "comum", criadoEm: T0 }];
  L.descobrirFedidos(e, T0 + 49 * HORA);
  assert.ok(e.colecao.cocos.includes("coco-fedido"));
  L.limparCoco(e, "a", T0 + 50 * HORA);
  assert.strictEqual(e.cocosLimpos, 1);
});

teste("álbum de fases: pular fases registra todas até a atual", () => {
  const e = L.estadoNovo(T0);
  e.totalDigeridas = 30;
  L.verificarEvolucao(e);
  assert.deepStrictEqual(e.colecao.fases, ["filhote", "morcego", "vampiro"]);
});

teste("backup da v1 importado hoje: migra até a versão atual sem perder nada", () => {
  const v1 = {
    versao: 1,
    ideias: [{ id: "i", texto: "ideia", palavras: 1, inicio: T0, fim: T0 + HORA }],
    lembretes: [{ id: "l", texto: "lembrete", criadoEm: T0 - HORA }],
    ultimaRefeicao: T0, descanso: { osso: 0, caca: 0, memoria: 0 },
  };
  const m = L.migrar(JSON.parse(JSON.stringify(v1)));
  assert.strictEqual(m.versao, L.VERSAO_ESQUEMA);
  assert.strictEqual(m.ideias[0].texto, "ideia");
  assert.strictEqual(m.lembretes[0].texto, "lembrete");
  assert.strictEqual(m.estadoBicho, "normal");
  assert.deepStrictEqual(m.colecao.cocos, ["coco-comum"]);
  assert.deepStrictEqual(m.colecao.fases, ["filhote"]);
  assert.strictEqual(m.cocosLimpos, 0);
  // o que exportamos é o próprio estado: exportar e importar de novo dá o mesmo
  assert.deepStrictEqual(L.migrar(JSON.parse(JSON.stringify(m))), m);
});

console.log(`\n${ok} testes passaram`);
