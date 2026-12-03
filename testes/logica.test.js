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

console.log(`\n${ok} testes passaram`);
