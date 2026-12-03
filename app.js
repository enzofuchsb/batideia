/* ============================================================
   BatIdeia – um morcego que COME IDEIAS e faz COCÔ DE LEMBRETES
   ------------------------------------------------------------
   Organização do arquivo:
     1. Constantes das regras do jogo
     2. Lógica pura (sem tela): estado, digestão, barras
        -> pode ser testada no Node (ver testes/logica.test.js)
     3. Pixel art (desenhos feitos com "mapas" de letras)
     4. Interface: Início, Lembretes, Jogos, Loja, Coleção (+ debug)
     5. Minigames
     6. Inicialização + service worker
   ============================================================ */

/* ---------- 1. REGRAS ---------- */
const HORA = 60 * 60 * 1000;
const MINUTO = 60 * 1000;
const REGRAS = {
  barrigas: 3,               // até 3 ideias digerindo ao mesmo tempo
  msPorPalavra: HORA,        // 1 hora por palavra
  maxPalavras: 60,
  limpezaPorCoco: 20,        // limpeza = 100 - 20 por cocô
  fomePorHora: 8,            // fome sobe 8 pontos por hora sem comer
  fomeQueCaiAoComer: 35,
  bravoCocos: 3,             // 3+ cocôs = bravo
  bravoFedidoMs: 48 * HORA,  // ou um cocô parado há mais de 48 h
  fedendoMs: 24 * HORA,      // passou de 24 h = "fedendo"
  bonusJogoMs: 60 * MINUTO,  // vencer adianta até 60 min
  descansoJogoMs: 20 * MINUTO,
  desfazerMs: 6000,
  efeitoHumorMs: 6 * HORA,   // quanto tempo dura um +15 / -10 de humor
  enjooSeguidas: 3,          // 3 ideias seguidas do mesmo tipo = enjoo
  enjooHumor: -10,
  // Etapa 2: cocô fedido, moedas e entrada diária
  fedidoMs: 48 * HORA,       // mais de 48 h sem limpar = cocô fedido
  fedidoLimpeza: 40,         // fedido suja o dobro (normal é 20)
  fedidoHumor: 10,           // e cada fedido tira 10 de humor
  vitoriaMin: 10, vitoriaMax: 30, // moedas por vencer um minigame
  diariaBase: 10, diariaPorDia: 5, diariaMax: 60,
  noturnoInicio: 22, noturnoFim: 6, // das 22h às 6h, ganhos em dobro
  // Abandono (o morcego nunca morre, nada se perde)
  tristeHumor: 30, tristeFome: 80,  // "mal cuidado" = Humor < 30 ou Fome > 80…
  tristeMs: 12 * HORA,              // …por 12 h = triste
  doenteMs: 24 * HORA,              // triste por mais 24 h (ou Limpeza 0 por 24 h) = doente
  fugiuMs: 48 * HORA,               // doente por mais 48 h = fugiu
  passoBichoMs: 30 * MINUTO,        // de quanto em quanto tempo a simulação olha o bicho
  chamarDeVoltaPreco: 50,
};

/* RARIDADE: sorteada quando o cocô nasce. Raro troca a cor do tipo. */
const RARIDADES = {
  comum:   { nome: "Comum",   moedas: 5 },
  dourado: { nome: "Dourado", moedas: 50,  coco: "coco-dourado" },
  cosmico: { nome: "Cósmico", moedas: 100, coco: "coco-cosmico" },
};
/* FASES do morcego, pelo total de ideias digeridas. Cada fase troca o
   sprite e libera itens novos na loja (com tela de comemoração). */
const FASES = [
  { id: "filhote",  nome: "Filhote",  min: 0 },
  { id: "morcego",  nome: "Morcego",  min: 5 },
  { id: "vampiro",  nome: "Vampiro",  min: 25 },
  { id: "lenda",    nome: "Lenda",    min: 75 },
];

/* SLOTS do quarto: cada um aceita um item de um "lugar" (parede, teto ou chão) */
const SLOTS = {
  parede: { nome: "Parede", lugar: "parede" },
  teto:   { nome: "Teto",   lugar: "teto" },
  chao1:  { nome: "Chão 1", lugar: "chao" },
  chao2:  { nome: "Chão 2", lugar: "chao" },
};

/* ITENS da loja. lugar = onde pode ficar; consumivel = gasta ao usar. */
const ITENS = {
  vela:          { nome: "Vela",          preco: 20,  fase: "filhote", lugar: "chao" },
  planta:        { nome: "Planta",        preco: 30,  fase: "filhote", lugar: "chao" },
  abajur:        { nome: "Abajur",        preco: 40,  fase: "filhote", lugar: "chao" },
  quadro:        { nome: "Quadro",        preco: 60,  fase: "morcego", lugar: "parede" },
  poleiro:       { nome: "Poleiro",       preco: 80,  fase: "morcego", lugar: "teto" },
  "bola-disco":  { nome: "Bola de disco", preco: 100, fase: "vampiro", lugar: "teto" },
  "sofa-caixao": { nome: "Sofá-caixão",   preco: 150, fase: "vampiro", lugar: "chao" },
  trofeu:        { nome: "Troféu",        preco: 200, fase: "lenda",   lugar: "chao" },
  remedio:       { nome: "Remédio",       preco: 30,  fase: "filhote", consumivel: true },
};

/* Tamanho de cada sprite de item (o viewBox do SVG), pra desenhar na escala do quarto */
const TAMANHO_ITEM = {
  vela: [7, 8], planta: [11, 10], abajur: [10, 8], quadro: [12, 10], poleiro: [14, 6],
  "bola-disco": [10, 12], "sofa-caixao": [14, 8], trofeu: [10, 10], remedio: [7, 6],
};
/* Onde cada slot fica no cenário, em pixels do quarto.svg (65 × 112):
   cx = centro horizontal; chão: "base" = linha onde o item pisa;
   parede/teto: "topo" = onde o item começa (o teto pendura num fio). */
const POSICAO_SLOT = {
  parede: { cx: 6.5,  topo: 54 },   // parede da esquerda, abaixo da janela
  teto:   { cx: 57.5, topo: 45, fio: 41 }, // pendurado à direita, abaixo do quadro do fundo
  chao1:  { cx: 7,    base: 91 },   // chão, canto esquerdo
  chao2:  { cx: 58,   base: 91 },   // chão, canto direito
};

const CHANCES = {             // [dourado, cósmico]
  normal: { dourado: 0.05, cosmico: 0.01 },
  maluca: { dourado: 0.15, cosmico: 0.03 },
};

/* TIPOS DE IDEIA: cada tipo tem um cocô de uma cor e um efeito.
   (moedas e raridade entram nas próximas etapas; o tipo já fica guardado) */
const TIPOS = {
  estudo:   { nome: "Estudo",   coco: "coco-estudo",   humor: 15 },   // Humor +15 ao comer
  trabalho: { nome: "Trabalho", coco: "coco-trabalho", moedas: 1.2 }, // moedas ×1,2 ao limpar
  maluca:   { nome: "Maluca",   coco: "coco-maluca",   raro: true },  // mais chance de cocô raro
  livre:    { nome: "Livre",    coco: "coco-comum" },                 // sem efeito
};
const VERSAO_ESQUEMA = 6; // 2: tipo · 3: moedas, raridade, sequência · 4: loja/quarto · 5: fase vista · 6: abandono e coleção
const CHAVE_SALVAR = "batideia-v1"; // mesma chave: a migração atualiza o que já está salvo
const CHAVE_RELOGIO = "batideia-debug-relogio"; // relógio adiantado do modo debug

/* Relógio do jogo. "deslocamento" permite ADIANTAR o tempo nos testes:
   no console do navegador, rode adiantarRelogio(5) pra pular 5 horas. */
let deslocamento = 0;
function agora() { return Date.now() + deslocamento; }

/* ---------- 2. LÓGICA PURA ---------- */

// Estado inicial de um morcego novinho
function estadoNovo(t) {
  return {
    versao: VERSAO_ESQUEMA,
    ideias: [],          // { id, texto, palavras, tipo, inicio, fim } (digerindo)
    lembretes: [],       // { id, texto, tipo, criadoEm } (cocôs prontos)
    ultimaRefeicao: t - 5 * HORA, // começa com um pouco de fome
    descanso: { osso: 0, caca: 0, memoria: 0 }, // quando cada jogo fica pronto
    efeitosHumor: [],    // { valor, expira }: bônus/castigos de humor temporários
    ultimosTipos: [],    // tipos das últimas ideias comidas (pra saber se enjoou)
    moedas: 0,
    moedasTotal: 0,      // tudo que já ganhou (pra estatística)
    sequencia: { atual: 0, maior: 0, ultimoDia: null }, // entrada diária
    totalDigeridas: 0,   // quantas ideias já viraram cocô (define a fase)
    itensComprados: [],  // ids dos itens decorativos que já são seus
    itensNoQuarto: { parede: null, teto: null, chao1: null, chao2: null },
    remedios: 0,         // remédios guardados (consumível)
    faseVista: "filhote", // última fase já comemorada (pra saber quando evoluiu)
    estadoBicho: "normal", // normal | triste | doente | fugiu
    bicho: { desde: t, ruimDesde: null, sujoDesde: null, checado: t }, // relógios do abandono
    cocosLimpos: 0,
    colecao: { cocos: [], fases: ["filhote"] }, // o que já foi descoberto
  };
}

/* MIGRAÇÃO: atualiza um estado salvo por uma versão antiga do app.
   Nada se perde: só preenche os campos novos com valores padrão. */
function migrar(estado) {
  const tipoValido = tp => (TIPOS[tp] ? tp : "livre");
  for (const i of estado.ideias) i.tipo = tipoValido(i.tipo);
  for (const l of estado.lembretes) {
    l.tipo = tipoValido(l.tipo);
    if (!RARIDADES[l.raridade]) l.raridade = "comum"; // cocôs antigos nascem comuns
  }
  if (typeof estado.moedas !== "number") estado.moedas = 0;
  if (typeof estado.moedasTotal !== "number") estado.moedasTotal = estado.moedas;
  if (!estado.sequencia) estado.sequencia = { atual: 0, maior: 0, ultimoDia: null };
  // antes da v4 não se contava o total: começa pelos cocôs que ainda estão no chão
  if (typeof estado.totalDigeridas !== "number") estado.totalDigeridas = estado.lembretes.length;
  if (!Array.isArray(estado.itensComprados)) estado.itensComprados = [];
  estado.itensNoQuarto = Object.assign({ parede: null, teto: null, chao1: null, chao2: null }, estado.itensNoQuarto);
  if (typeof estado.remedios !== "number") estado.remedios = 0;
  // quem já estava numa fase não ganha comemoração atrasada
  if (!FASES.some(f => f.id === estado.faseVista)) estado.faseVista = faseAtual(estado).id;
  // v6: abandono e coleção
  if (!ESTADOS_BICHO.includes(estado.estadoBicho)) estado.estadoBicho = "normal";
  if (!estado.bicho) {
    const agoraMigracao = Date.now();
    estado.bicho = { desde: agoraMigracao, ruimDesde: null, sujoDesde: null, checado: agoraMigracao };
  }
  if (typeof estado.cocosLimpos !== "number") estado.cocosLimpos = 0;
  if (!estado.colecao) {
    // descobre o que já existe: cocôs no chão e fases até a atual
    const indiceAtual = FASES.findIndex(f => f.id === faseAtual(estado).id);
    estado.colecao = { cocos: [], fases: FASES.slice(0, indiceAtual + 1).map(f => f.id) };
    estado.lembretes.forEach(l => descobrirCoco(estado, l, 0));
  }
  if (!Array.isArray(estado.efeitosHumor)) estado.efeitosHumor = [];
  if (!Array.isArray(estado.ultimosTipos)) estado.ultimosTipos = [];
  estado.versao = VERSAO_ESQUEMA;
  return estado;
}

function contarPalavras(texto) {
  const t = texto.trim();
  return t ? t.split(/\s+/).length : 0;
}

function gerarId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// Pode comer? Precisa de barriga livre e texto válido
function podeAlimentar(estado, texto) {
  const n = contarPalavras(texto);
  return estado.ideias.length < REGRAS.barrigas && n > 0 && n <= REGRAS.maxPalavras;
}

/* Come uma ideia: ela entra numa barriga e começa a digerir.
   Retorna false se não deu, ou { enjoou } se comeu. */
function alimentar(estado, texto, t, tipo = "livre") {
  if (!podeAlimentar(estado, texto)) return false;
  if (!TIPOS[tipo]) tipo = "livre";
  const palavras = contarPalavras(texto);
  estado.ideias.push({
    id: gerarId(),
    texto: texto.trim(),
    palavras,
    tipo,
    inicio: t,
    fim: t + palavras * REGRAS.msPorPalavra,
  });

  // efeitos do tipo no humor (duram algumas horas)
  estado.efeitosHumor = estado.efeitosHumor.filter(e => e.expira > t); // tira os vencidos
  if (TIPOS[tipo].humor) estado.efeitosHumor.push({ valor: TIPOS[tipo].humor, expira: t + REGRAS.efeitoHumorMs });

  // enjoo: 3 ideias seguidas do mesmo tipo (Livre não conta, ele é "sem efeito")
  estado.ultimosTipos = [...estado.ultimosTipos, tipo].slice(-REGRAS.enjooSeguidas);
  const enjoou = tipo !== "livre" && estado.ultimosTipos.length === REGRAS.enjooSeguidas &&
    estado.ultimosTipos.every(tp => tp === tipo);
  if (enjoou) estado.efeitosHumor.push({ valor: REGRAS.enjooHumor, expira: t + REGRAS.efeitoHumorMs });

  // comer diminui a fome: "voltamos" a última refeição no tempo
  const fomeDepois = Math.max(0, calcularFome(estado, t) - REGRAS.fomeQueCaiAoComer);
  estado.ultimaRefeicao = t - (fomeDepois / REGRAS.fomePorHora) * HORA;
  return { enjoou };
}

/* DIGESTÃO: olha as ideias e transforma em cocô (lembrete) as que já
   terminaram. Como tudo é baseado em timestamps, funciona mesmo que o
   app tenha ficado fechado: ao abrir, calculamos o que já terminou.
   Retorna quantos cocôs novos saíram. */
function processarDigestao(estado, t, sorte = Math.random) {
  const prontas = estado.ideias.filter(i => i.fim <= t);
  estado.ideias = estado.ideias.filter(i => i.fim > t);
  for (const i of prontas) {
    // o cocô "nasceu" na hora em que a digestão terminou (não na hora que abrimos o app)
    const coco = {
      id: i.id, texto: i.texto, tipo: i.tipo, criadoEm: i.fim,
      raridade: sortearRaridade(i.tipo, sorte),
    };
    estado.lembretes.push(coco);
    descobrirCoco(estado, coco, 0);
  }
  estado.lembretes.sort((a, b) => a.criadoEm - b.criadoEm);
  estado.totalDigeridas = (estado.totalDigeridas || 0) + prontas.length;
  return prontas.length;
}

/* Sorteio: um número de 0 a 1. Ex. (normal): abaixo de 0,01 = cósmico,
   abaixo de 0,06 = dourado, o resto = comum. "sorte" pode ser trocada nos testes. */
function sortearRaridade(tipo, sorte = Math.random) {
  const c = tipo === "maluca" ? CHANCES.maluca : CHANCES.normal;
  const n = sorte();
  if (n < c.cosmico) return "cosmico";
  if (n < c.cosmico + c.dourado) return "dourado";
  return "comum";
}

function estaFedido(lembrete, t) { return t - lembrete.criadoEm > REGRAS.fedidoMs; }

// Modo noturno: das 22h às 6h (hora do aparelho) todo ganho vale o dobro
function ehNoturno(t) {
  const h = new Date(t).getHours();
  return h >= REGRAS.noturnoInicio || h < REGRAS.noturnoFim;
}
function multiplicadorNoturno(t) { return ehNoturno(t) ? 2 : 1; }

// Moedas por limpar um cocô: raridade × tipo (Trabalho ×1,2) × noturno
function moedasDoCoco(lembrete, t) {
  const base = RARIDADES[lembrete.raridade || "comum"].moedas;
  const tipo = (TIPOS[lembrete.tipo] || TIPOS.livre).moedas || 1;
  return Math.round(base * tipo) * multiplicadorNoturno(t);
}

// Moedas por vencer: 10 a 30 conforme o desempenho (0 = no limite, 1 = perfeito)
function moedasVitoria(desempenho, t) {
  const d = Math.max(0, Math.min(1, desempenho));
  return Math.round(REGRAS.vitoriaMin + (REGRAS.vitoriaMax - REGRAS.vitoriaMin) * d) * multiplicadorNoturno(t);
}

// Doente (ou fugido) não ganha moedas
function podeGanharMoedas(estado) { return estado.estadoBicho !== "doente" && estado.estadoBicho !== "fugiu"; }
function ganharMoedas(estado, valor) {
  if (!podeGanharMoedas(estado)) return 0;
  estado.moedas += valor;
  estado.moedasTotal += valor;
  return valor;
}

// Limpa um cocô e paga por ele. Retorna as moedas ganhas (ou null se não achou).
function limparCoco(estado, id, t) {
  const l = estado.lembretes.find(x => x.id === id);
  if (!l) return null;
  estado.lembretes = estado.lembretes.filter(x => x.id !== id);
  estado.cocosLimpos = (estado.cocosLimpos || 0) + 1;
  descobrirCoco(estado, l, t); // se estava fedido, o fedido entra no álbum
  return ganharMoedas(estado, moedasDoCoco(l, t));
}

/* ENTRADA DIÁRIA: na primeira abertura de cada dia ganha 10 + 5 por dia
   seguido (máx. 60). Pulou um dia, a sequência volta pra 1.
   Retorna { ganho, dias } se pagou hoje, ou null se já tinha pago. */
function diaDe(t) {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function diaAnterior(t) {
  const d = new Date(t);
  d.setDate(d.getDate() - 1); // funciona até na virada do mês e no horário de verão
  return diaDe(d.getTime());
}
function entradaDiaria(estado, t) {
  const seq = estado.sequencia;
  const hoje = diaDe(t);
  if (seq.ultimoDia === hoje) return null;
  seq.atual = seq.ultimoDia === diaAnterior(t) ? seq.atual + 1 : 1;
  seq.maior = Math.max(seq.maior, seq.atual);
  seq.ultimoDia = hoje;
  const base = Math.min(REGRAS.diariaMax, REGRAS.diariaBase + REGRAS.diariaPorDia * (seq.atual - 1));
  return { ganho: ganharMoedas(estado, base * multiplicadorNoturno(t)), dias: seq.atual };
}

/* ---------- Abandono: normal → triste → doente → fugiu ----------
   Tudo por timestamp: ao abrir o app, "simulamos" o tempo que passou em
   passos de 30 min, olhando Humor, Fome e Limpeza em cada momento.
   Assim funciona igual com o app aberto ou fechado. */
const ESTADOS_BICHO = ["normal", "triste", "doente", "fugiu"];

// Como o estado estava num instante ts (só conta os cocôs que já tinham nascido)
function fotoNoTempo(estado, ts) {
  return Object.assign({}, estado, { lembretes: estado.lembretes.filter(l => l.criadoEm <= ts) });
}

function atualizarBicho(estado, t) {
  const b = estado.bicho;
  if (estado.estadoBicho === "fugiu") { b.checado = t; return estado.estadoBicho; }
  // não volta no tempo, e no máximo 30 dias de simulação (é mais que suficiente)
  let ts = Math.max(b.checado, t - 30 * 24 * HORA);
  while (ts < t && estado.estadoBicho !== "fugiu") {
    ts = Math.min(t, ts + REGRAS.passoBichoMs);
    const foto = fotoNoTempo(estado, ts);
    const ruim = calcularHumor(foto, ts) < REGRAS.tristeHumor || calcularFome(foto, ts) > REGRAS.tristeFome;
    const sujo = calcularLimpeza(foto, ts) === 0;
    b.ruimDesde = ruim ? (b.ruimDesde ?? ts) : null;
    b.sujoDesde = sujo ? (b.sujoDesde ?? ts) : null;
    const sujoDemais = b.sujoDesde !== null && ts - b.sujoDesde >= REGRAS.doenteMs;
    const muda = novo => { estado.estadoBicho = novo; b.desde = ts; };

    if (estado.estadoBicho === "normal") {
      if (sujoDemais) muda("doente");
      else if (b.ruimDesde !== null && ts - b.ruimDesde >= REGRAS.tristeMs) muda("triste");
    } else if (estado.estadoBicho === "triste") {
      if (sujoDemais || ts - b.desde >= REGRAS.doenteMs) muda("doente");
    } else if (estado.estadoBicho === "doente") {
      if (ts - b.desde >= REGRAS.fugiuMs) muda("fugiu");
    }
  }
  b.checado = t;
  return estado.estadoBicho;
}

/* CUIDAR (alimentar, limpar, jogar ou usar Remédio): cura triste e doente
   e zera os relógios de "mal cuidado". Não traz de volta quem fugiu. */
function cuidar(estado, t) {
  if (estado.estadoBicho === "fugiu") return false;
  const estava = estado.estadoBicho;
  estado.estadoBicho = "normal";
  Object.assign(estado.bicho, { desde: t, ruimDesde: null, sujoDesde: null, checado: Math.max(estado.bicho.checado, t) });
  return estava !== "normal"; // true = curou
}

function usarRemedio(estado, t) {
  if (estado.remedios < 1 || (estado.estadoBicho !== "doente" && estado.estadoBicho !== "triste")) return false;
  estado.remedios -= 1;
  cuidar(estado, t);
  return true;
}

// CHAMAR DE VOLTA: pagando 50 moedas ("moedas") ou vencendo um minigame ("jogo")
function chamarDeVolta(estado, t, como) {
  if (estado.estadoBicho !== "fugiu") return false;
  if (como === "moedas") {
    if (estado.moedas < REGRAS.chamarDeVoltaPreco) return false;
    estado.moedas -= REGRAS.chamarDeVoltaPreco;
  }
  estado.estadoBicho = "normal";
  Object.assign(estado.bicho, { desde: t, ruimDesde: null, sujoDesde: null, checado: t });
  estado.ultimaRefeicao = Math.max(estado.ultimaRefeicao, t - 5 * HORA); // volta com um pouco de fome, não faminto
  return true;
}

/* ---------- Coleção ---------- */
// Os 7 cocôs do álbum (na ordem do álbum)
const ALBUM_COCOS = ["coco-comum", "coco-estudo", "coco-trabalho", "coco-maluca", "coco-dourado", "coco-cosmico", "coco-fedido"];
const NOME_COCO = {
  "coco-comum": "Comum", "coco-estudo": "Estudo", "coco-trabalho": "Trabalho", "coco-maluca": "Maluca",
  "coco-dourado": "Dourado", "coco-cosmico": "Cósmico", "coco-fedido": "Fedido",
};
// Qual figurinha um cocô vale: raro > cor do tipo; e, se já fedeu, também o fedido
function descobrirCoco(estado, l, t) {
  const c = estado.colecao;
  const raro = RARIDADES[l.raridade] && RARIDADES[l.raridade].coco;
  const nome = raro || (TIPOS[l.tipo] || TIPOS.livre).coco;
  if (!c.cocos.includes(nome)) c.cocos.push(nome);
  if (t && estaFedido(l, t) && !c.cocos.includes("coco-fedido")) c.cocos.push("coco-fedido");
}
function descobrirFedidos(estado, t) { estado.lembretes.forEach(l => descobrirCoco(estado, l, t)); }

/* ---------- Loja e quarto ---------- */

/* EVOLUÇÃO: se a fase atual passou da última comemorada, marca como vista
   e retorna a fase nova (pra mostrar a comemoração). Senão retorna null. */
function verificarEvolucao(estado) {
  const atual = faseAtual(estado);
  const indice = id => FASES.findIndex(f => f.id === id);
  if (indice(atual.id) > indice(estado.faseVista)) {
    estado.faseVista = atual.id;
    // todas as fases até a atual entram no álbum (mesmo se pulou alguma)
    FASES.slice(0, indice(atual.id) + 1).forEach(f => { if (!estado.colecao.fases.includes(f.id)) estado.colecao.fases.push(f.id); });
    return atual;
  }
  if (indice(atual.id) < indice(estado.faseVista)) estado.faseVista = atual.id; // (só acontece no debug)
  return null;
}
// Itens que uma fase libera (pra listar na comemoração)
function itensDaFase(faseId) {
  return Object.keys(ITENS).filter(id => ITENS[id].fase === faseId);
}

/* SPRITE do morcego por fase e humor. Só a fase Morcego tem sprites de
   humor; nas outras fases o humor usa o bat-morcego-* como aproximação. */
const HUMORES = ["feliz", "comendo", "dormindo", "triste", "doente"];
function spriteMorcego(faseId, humor) {
  if (humor === "feliz" || !HUMORES.includes(humor)) return `bat-${faseId}`;
  return `bat-morcego-${humor}`;
}
// tamanho (viewBox) de cada sprite de fase: o filhote é menor
const TAMANHO_MORCEGO = { filhote: [32, 26], morcego: [42, 34], vampiro: [42, 33], lenda: [42, 34] };

// Fase atual: a última cujo mínimo já foi alcançado
function faseAtual(estado) {
  return FASES.filter(f => (estado.totalDigeridas || 0) >= f.min).pop();
}
function itemLiberado(estado, id) {
  const indice = fid => FASES.findIndex(f => f.id === fid);
  return indice(ITENS[id].fase) <= indice(faseAtual(estado).id);
}

/* Compra um item. Retorna "ok" ou o motivo de não dar:
   "fase" (bloqueado), "moedas" (não tem dinheiro), "ja-tem" (decoração repetida). */
function comprar(estado, id) {
  const item = ITENS[id];
  if (!item) return "item";
  if (!itemLiberado(estado, id)) return "fase";
  if (!item.consumivel && estado.itensComprados.includes(id)) return "ja-tem";
  if (estado.moedas < item.preco) return "moedas";
  estado.moedas -= item.preco;
  if (item.consumivel) estado.remedios += 1;
  else estado.itensComprados.push(id);
  return "ok";
}

// Slots onde um item pode ficar (ex.: vela -> chao1 e chao2)
function slotsDoItem(id) {
  return Object.keys(SLOTS).filter(sl => SLOTS[sl].lugar === ITENS[id].lugar);
}
function slotDoItem(estado, id) {
  return Object.keys(estado.itensNoQuarto).find(sl => estado.itensNoQuarto[sl] === id) || null;
}

/* Coloca um item comprado num slot. Se o item já estava em outro slot,
   ele muda de lugar; se o slot tinha outro item, esse volta pro "guardado". */
function colocar(estado, id, slot) {
  if (!estado.itensComprados.includes(id) || !slotsDoItem(id).includes(slot)) return false;
  const antigo = slotDoItem(estado, id);
  if (antigo) estado.itensNoQuarto[antigo] = null;
  estado.itensNoQuarto[slot] = id;
  return true;
}
function retirar(estado, slot) { estado.itensNoQuarto[slot] = null; }

function limitar(v) { return Math.max(0, Math.min(100, Math.round(v))); }

function calcularFome(estado, t) {
  return limitar(((t - estado.ultimaRefeicao) / HORA) * REGRAS.fomePorHora);
}

// Cada cocô suja 20; cocô fedido (mais de 48 h) suja 40
function calcularLimpeza(estado, t = Infinity) {
  const sujeira = estado.lembretes.reduce((soma, l) =>
    soma + (t !== Infinity && estaFedido(l, t) ? REGRAS.fedidoLimpeza : REGRAS.limpezaPorCoco), 0);
  return limitar(100 - sujeira);
}

function estaBravo(estado, t) {
  return estado.lembretes.length >= REGRAS.bravoCocos ||
    estado.lembretes.some(l => t - l.criadoEm > REGRAS.bravoFedidoMs);
}

// Humor depende da fome e da limpeza. Bravo derruba o humor.
function calcularHumor(estado, t) {
  const fome = calcularFome(estado, t);
  const limpeza = calcularLimpeza(estado, t);
  let humor = 100 - fome * 0.5 - (100 - limpeza) * 0.6;
  // cocô fedido derruba o humor mais rápido
  humor -= REGRAS.fedidoHumor * estado.lembretes.filter(l => estaFedido(l, t)).length;
  // soma os efeitos temporários ainda valendo (Estudo +15, enjoo -10...)
  for (const e of estado.efeitosHumor || []) if (e.expira > t) humor += e.valor;
  if (estaBravo(estado, t)) humor = Math.min(humor, 15);
  return limitar(humor);
}

function estaFedendo(lembrete, t) { return t - lembrete.criadoEm > REGRAS.fedendoMs; }

// Bônus de minigame: adianta até 60 min da ideia MAIS ATRASADA (a que termina por último)
function aplicarBonus(estado, t) {
  if (!estado.ideias.length) return 0;
  const atrasada = estado.ideias.reduce((a, b) => (b.fim > a.fim ? b : a));
  const reduzir = Math.min(REGRAS.bonusJogoMs, Math.max(0, atrasada.fim - t));
  atrasada.fim -= reduzir;
  processarDigestao(estado, t);
  return reduzir;
}

// "2h 10m", "12m 05s", "3d 4h"
function formatarDuracao(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60), seg = s % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
  if (m > 0) return `${m}m ${String(seg).padStart(2, "0")}s`;
  return `${seg}s`;
}

// Lê um backup e confere se tem o formato certo
function validarBackup(obj) {
  return obj && Array.isArray(obj.ideias) && Array.isArray(obj.lembretes) &&
    typeof obj.ultimaRefeicao === "number" && obj.descanso && typeof obj.descanso === "object";
}

// Deixa a lógica disponível pros testes no Node
if (typeof module !== "undefined") {
  module.exports = {
    REGRAS, TIPOS, RARIDADES, POSICAO_SLOT, TAMANHO_ITEM, HORA, MINUTO, VERSAO_ESQUEMA, estadoNovo, migrar,
    sortearRaridade, estaFedido, ehNoturno, moedasDoCoco, moedasVitoria, limparCoco,
    entradaDiaria, diaDe, FASES, ITENS, SLOTS, faseAtual, itemLiberado, comprar, colocar,
    retirar, slotsDoItem, slotDoItem, verificarEvolucao, itensDaFase, spriteMorcego, HUMORES,
    atualizarBicho, cuidar, usarRemedio, chamarDeVolta, ganharMoedas, ALBUM_COCOS, descobrirFedidos, contarPalavras, podeAlimentar, alimentar,
    processarDigestao, calcularFome, calcularLimpeza, calcularHumor, estaBravo,
    estaFedendo, aplicarBonus, formatarDuracao, validarBackup,
  };
}

/* ---------- 3. PIXEL ART ----------
   Cada desenho é uma lista de linhas; cada letra é um pixel de uma cor
   (ponto = transparente). A função pixelSvg transforma isso em SVG. */
const CORES = {
  K: "#1B1030", P: "#5A3EA8", L: "#8B6CE0", W: "#FFFFFF", R: "#FF8FB0",
  I: "#F29BC8", B: "#DCCBFF", M: "#8A5A2B", H: "#BF8A4C", D: "#3B2312",
  O: "#F2EEFF", A: "#FFB547", Y: "#FFD27A", V: "#A78BFA", G: "#4FD1A0",
  C: "#B3A9D9", Z: "#B3A9D9", X: "#C0485E",
};

function pixelSvg(linhas, cores = CORES, rotulo = "") {
  const altura = linhas.length, largura = linhas[0].length;
  let rects = "";
  linhas.forEach((linha, y) => {
    [...linha].forEach((c, x) => {
      if (c !== "." && cores[c]) rects += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${cores[c]}"/>`;
    });
  });
  const aria = rotulo ? `role="img" aria-label="${rotulo}"` : 'aria-hidden="true"';
  return `<svg viewBox="0 0 ${largura} ${altura}" shape-rendering="crispEdges" ${aria}>${rects}</svg>`;
}

/* Sprites em pixel art: assets/sprites/ (personagens, cocôs, itens, ícones)
   e assets/cenario/ (fundo). Cada expressão do morcego é um arquivo. */
const sprite = nome => `assets/sprites/${nome}.svg`;
const SPRITES = {
  feliz: sprite("bat-morcego"), comendo: sprite("bat-morcego-comendo"),
  dormindo: sprite("bat-morcego-dormindo"), triste: sprite("bat-morcego-triste"),
  bravo: sprite("bat-morcego-triste"), // não há sprite "bravo": usa o triste
  coco: sprite("coco-comum"), osso: sprite("osso"), quarto: "assets/cenario/quarto.svg",
};
/* Sprite do cocô: fedido (48 h+) > raro (dourado/cósmico) > cor do tipo.
   Sem "t" (ex.: ideia na barriga) só olha o tipo. */
function spriteCoco(l, t) {
  if (t && estaFedido(l, t)) return sprite("coco-fedido");
  const raro = RARIDADES[l.raridade] && RARIDADES[l.raridade].coco;
  return sprite(raro || (TIPOS[l.tipo] || TIPOS.livre).coco);
}
const ICONE_MOEDA = `<img class="pix" src="${sprite("icone-moeda")}" alt="moedas">`;
function img(src, alt = "") { return `<img class="pix" src="${src}" alt="${alt}" draggable="false">`; }

// Ícones da navbar (paths do design original, em currentColor)
const ICONES = {
  bat: `<svg viewBox="0 0 12 7" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M0 0h2v5h-2zM10 0h2v5h-2zM2 1h2v2h-2zM8 1h2v2h-2zM4 2h4v3h-4zM2 3h1v4h-1zM9 3h1v4h-1zM3 4h1v1h-1zM8 4h1v1h-1zM1 5h1v1h-1zM5 5h2v1h-2zM10 5h1v1h-1z"/></svg>`,
  coco: `<svg viewBox="0 0 9 8" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M4 0h1v8h-1zM3 1h1v4h-1zM5 1h1v4h-1zM2 2h1v6h-1zM6 2h1v6h-1zM1 4h1v4h-1zM7 4h1v4h-1zM0 5h1v2h-1zM8 5h1v2h-1zM3 6h1v2h-1zM5 6h1v2h-1z"/></svg>`,
  controle: `<svg viewBox="0 0 12 6" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M1 0h10v2h-10zM0 1h1v3h-1zM11 1h1v3h-1zM1 2h1v1h-1zM3 2h6v1h-6zM10 2h1v1h-1zM4 3h6v1h-6zM1 4h1v1h-1zM3 4h2v1h-2zM7 4h4v1h-4zM2 5h2v1h-2zM8 5h2v1h-2z"/></svg>`,
};

/* ---------- 4. INTERFACE ---------- */
if (typeof document !== "undefined") iniciarApp();

function iniciarApp() {
  const $ = id => document.getElementById(id);
  let estado = carregar();
  let comendoAte = 0;       // morcego fica com cara de "comendo" por uns segundos
  let falaComendo = "";     // o que ele diz enquanto come (depende do tipo)
  let desfazer = null;      // { lembrete, timer }
  let telaAtual = "inicio";

  /* MODO DEBUG: abra com ?debug=1. Mostra um painel com atalhos de teste.
     O relógio adiantado fica salvo enquanto o debug estiver ligado. */
  const debug = { ativo: new URLSearchParams(location.search).get("debug") === "1", humor: null };
  if (debug.ativo) deslocamento = Number(localStorage.getItem(CHAVE_RELOGIO)) || 0;

  /* ----- salvar / carregar ----- */
  function carregar() {
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE_SALVAR));
      if (validarBackup(salvo)) return migrar(salvo);
    } catch (e) { /* dado corrompido: começa do zero */ }
    return estadoNovo(agora());
  }
  function salvar() { localStorage.setItem(CHAVE_SALVAR, JSON.stringify(estado)); }

  // Pede ao navegador pra não apagar nossos dados quando faltar espaço
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();

  /* ----- desenhos fixos ----- */
  $("quarto-fundo").innerHTML = img(SPRITES.quarto);
  document.querySelectorAll(".ico[data-ico]").forEach(el => { el.innerHTML = ICONES[el.dataset.ico] || ""; });

  /* ----- navegação ----- */
  document.querySelectorAll(".aba").forEach(aba => {
    aba.addEventListener("click", () => irPara(aba.dataset.tela));
  });
  function irPara(tela) {
    telaAtual = tela;
    document.querySelectorAll(".tela").forEach(s => s.classList.toggle("ativa", s.id === "tela-" + tela));
    document.querySelectorAll(".aba").forEach(a => {
      a.classList.toggle("ativa", a.dataset.tela === tela);
      if (a.dataset.tela === tela) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    atualizar();
  }

  /* ----- alimentar ----- */
  const campo = $("ideia");
  campo.addEventListener("input", atualizarFormulario);
  $("form-ideia").addEventListener("submit", e => {
    e.preventDefault();
    const tipo = document.querySelector('input[name="tipo"]:checked').value;
    if (estado.estadoBicho === "fugiu") return; // não tem quem coma
    const comeu = alimentar(estado, campo.value, agora(), tipo);
    if (comeu) {
      const curou = cuidar(estado, agora());
      campo.value = "";
      comendoAte = Date.now() + 2000; // cara de "comendo" por 2 s
      falaComendo = comeu.enjoou ? "Bleh… de novo? Enjoei!"
        : tipo === "estudo" ? "Nham! Estudar me deixa feliz!"
        : tipo === "trabalho" ? "Nham! Ideia de trabalho, hein?"
        : tipo === "maluca" ? "Nham! Que ideia doida!"
        : "Nham nham! Que ideia boa.";
      if (curou) falaComendo = "Nham! Já tô me sentindo melhor!";
      salvar();
      atualizar();
    }
  });
  function atualizarFormulario() {
    const n = contarPalavras(campo.value);
    const cont = $("contador");
    cont.textContent = `${n}/${REGRAS.maxPalavras} palavras`;
    cont.classList.toggle("estourou", n > REGRAS.maxPalavras);
    const cheio = estado.ideias.length >= REGRAS.barrigas;
    const fugiu = estado.estadoBicho === "fugiu";
    $("btn-alimentar").disabled = fugiu || cheio || !podeAlimentar(estado, campo.value);
    campo.disabled = fugiu;
    campo.placeholder = fugiu ? "o morcego fugiu… chame ele de volta"
      : cheio ? "barrigas cheias… espere digerir" : "ex: ligar pro cliente";
  }

  /* ----- fala e expressão do morcego ----- */
  /* Retorna [humor do sprite, fala]. Humores: feliz, comendo, dormindo, triste, doente.
     (o "doente" de verdade vem da etapa do abandono; aqui ele já é lido do estado) */
  function humorAtual(t) {
    if (debug.humor) return [debug.humor, "(debug: humor forçado)"];
    const hora = new Date(t).getHours();
    const limpeza = calcularLimpeza(estado, t);
    const fome = calcularFome(estado, t);
    if (Date.now() < comendoAte) return ["comendo", falaComendo];
    if (estado.estadoBicho === "doente") return ["doente", "Tô dodói… me dá remédio ou comida?"];
    if (estado.estadoBicho === "triste") return ["triste", "Tô tristinho… cuida de mim?"];
    if (estaBravo(estado, t)) return ["triste", "Limpa essa bagunça!!"];
    if (hora < 6) return ["dormindo", "Zzz… (sonhando com ideias)"];
    if (estado.ideias.length >= REGRAS.barrigas) return ["feliz", "Tô cheio! Digerindo…"];
    if (limpeza < 70) return ["triste", "Tá ficando fedido aqui…"];
    if (fome >= 60) return ["triste", "Tô com fome de ideia!"];
    return ["feliz", "Tô feliz! Me dá mais ideia?"];
  }

  /* ----- desenhar tela Início ----- */
  let ultimaExpressao = "";
  function desenharInicio(t) {
    $("b-fome").style.width = calcularFome(estado, t) + "%";
    $("b-humor").style.width = calcularHumor(estado, t) + "%";
    $("b-limpeza").style.width = calcularLimpeza(estado, t) + "%";

    // barrigas: uma caixinha por vaga
    let html = "";
    for (let i = 0; i < REGRAS.barrigas; i++) {
      const ideia = estado.ideias[i];
      if (!ideia) { html += `<div class="painel barriga livre">livre</div>`; continue; }
      const total = ideia.fim - ideia.inicio;
      const pct = Math.min(100, ((t - ideia.inicio) / total) * 100);
      html += `<div class="painel barriga" title="${escapar(ideia.texto)} (${TIPOS[ideia.tipo].nome})">
        <span class="tempo"><img class="pix mini" src="${spriteCoco(ideia)}" alt="">${formatarDuracao(ideia.fim - t)}</span>
        <div class="trilho"><div class="enchimento roxo" style="width:${pct}%"></div></div></div>`;
    }
    $("barrigas").innerHTML = html;

    // fugiu: quarto vazio com bilhete
    const fugiu = estado.estadoBicho === "fugiu";
    $("centro-morcego").hidden = fugiu;
    $("bilhete").hidden = !fugiu;
    if (fugiu) {
      $("btn-voltar-moedas").disabled = estado.moedas < REGRAS.chamarDeVoltaPreco;
      $("btn-remedio").hidden = true;
      desenharItensQuarto();
      desenharCocosChao(t);
      atualizarFormulario();
      return;
    }
    // remédio à mão quando ele está triste ou doente
    const precisa = estado.estadoBicho === "doente" || estado.estadoBicho === "triste";
    $("btn-remedio").hidden = !(precisa && estado.remedios > 0);
    $("remedio-qtd").textContent = estado.remedios;

    const [expressao, fala] = humorAtual(t);
    const chaveSprite = faseAtual(estado).id + expressao;
    if (chaveSprite !== ultimaExpressao) {
      const m = $("morcego");
      const fase = faseAtual(estado);
      const [w, h] = TAMANHO_MORCEGO[fase.id];
      m.innerHTML = img(sprite(spriteMorcego(fase.id, expressao)), `${fase.nome} ${expressao}`);
      // 6 px de tela por pixel do sprite: o filhote fica menor que os outros
      m.style.width = w * 6 + "px";
      m.style.height = h * 6 + "px";
      m.className = "morcego " + (expressao === "comendo" ? "comendo" : expressao === "dormindo" ? "" : "voando");
      ultimaExpressao = chaveSprite;
    }
    $("fala").textContent = fala;

    desenharItensQuarto();
    desenharCocosChao(t);
    atualizarFormulario();
  }

  // cocôs no chão: posição "aleatória" mas fixa pra cada lembrete
  function desenharCocosChao(t) {
    const chao = $("cocos-chao");
    const ids = estado.lembretes.map(l => l.id + estaFedendo(l, t) + estaFedido(l, t)).join();
    if (chao.dataset.ids !== ids) {
      chao.dataset.ids = ids;
      chao.innerHTML = estado.lembretes.slice(0, 10).map((l, i) => {
        const h = hash(l.id);
        const x = 4 + ((h % 20) + i * 31) % 80;
        const y = 8 + ((h >> 4) + i * 23) % 55;
        return `<button class="coco-chao ${estaFedendo(l, t) ? "fedendo" : ""}" style="left:${x}%;top:${y}%"
          aria-label="Lembrete: ${escapar(l.texto)}" data-ir="lembretes">${img(spriteCoco(l, t))}</button>`;
      }).join("");
    }
  }
  /* Itens comprados desenhados sobre o cenário (atrás do morcego).
     Converte a posição do slot (em pixels do quarto.svg) pra CSS com a unidade --u. */
  function desenharItensQuarto() {
    const camada = $("itens-quarto");
    const chave = JSON.stringify(estado.itensNoQuarto);
    if (camada.dataset.chave === chave) return; // nada mudou
    camada.dataset.chave = chave;
    camada.innerHTML = Object.entries(estado.itensNoQuarto).filter(([, id]) => id).map(([slot, id]) => {
      const [w, h] = TAMANHO_ITEM[id];
      const pos = POSICAO_SLOT[slot];
      const fundo = pos.base !== undefined ? pos.base : pos.topo + h; // y da parte de baixo do item
      const u = v => `calc(var(--u) * ${v})`;
      let html = `<img class="item-quarto" src="${sprite("item-" + id)}" alt=""
        style="left:${u(pos.cx - w / 2)};bottom:${u(112 - fundo)};width:${u(w)}">`;
      if (pos.fio !== undefined) // fiozinho do teto
        html += `<span class="fio" style="left:${u(pos.cx - 0.5)};bottom:${u(112 - pos.topo)};width:${u(1)};height:${u(pos.topo - pos.fio)}"></span>`;
      return html;
    }).join("");
  }

  $("cocos-chao").addEventListener("click", e => { if (e.target.closest(".coco-chao")) irPara("lembretes"); });

  /* ----- tela Lembretes ----- */
  function desenharLembretes(t) {
    const lista = $("lista-lembretes");
    // mais antigos (mais fedidos) primeiro
    lista.innerHTML = estado.lembretes.map(l => {
      const fedido = estaFedido(l, t);
      const fede = !fedido && estaFedendo(l, t);
      const raro = l.raridade !== "comum";
      const borda = fedido ? "fedido" : fede ? "fedendo" : raro ? `raro-${l.raridade}-borda` : "";
      const estado2 = fedido ? ' · <span class="tag-fedido">FEDIDO</span>' : fede ? ' · <span class="tag-fedendo">fedendo</span>' : "";
      return `<li class="painel item ${borda}">
        <span class="ico-grande">${img(spriteCoco(l, t))}</span>
        <div class="meio"><p class="texto">${escapar(l.texto)}</p>
          <p class="meta"><span class="tag-tipo tipo-${l.tipo}">${TIPOS[l.tipo].nome}</span>${raro ? ` · <span class="tag-raro raro-${l.raridade}">${RARIDADES[l.raridade].nome}</span>` : ""}
            · <span class="moeda-ganho">${ICONE_MOEDA}+${moedasDoCoco(l, t)}</span></p>
          <p class="meta">solto há ${formatarDuracao(t - l.criadoEm)}${estado2}</p></div>
        <button class="btn ambar pequeno" data-limpar="${l.id}">LIMPAR</button></li>`;
    }).join("");
    $("vazio-lembretes").hidden = estado.lembretes.length > 0;
  }
  $("lista-lembretes").addEventListener("click", e => {
    const btn = e.target.closest("[data-limpar]");
    if (btn) limpar(btn.dataset.limpar);
  });

  function limpar(id) {
    const lembrete = estado.lembretes.find(l => l.id === id);
    if (!lembrete) return;
    confirmarDesfazer(); // se havia outro pendente, efetiva antes
    const t = agora();
    const doenteAntes = !podeGanharMoedas(estado);
    const ganho = limparCoco(estado, id, t);
    const curou = cuidar(estado, t);
    salvar();
    desfazer = { lembrete, ganho, timer: setTimeout(confirmarDesfazer, REGRAS.desfazerMs) };
    clearTimeout(mostrarAviso.timer);
    $("toast-desfazer").hidden = false;
    $("toast-texto").innerHTML = doenteAntes ? `Limpo! (doente não ganha moedas)${curou ? " Ele melhorou!" : ""}`
      : `Limpo! <span class="moeda-ganho">${ICONE_MOEDA}+${ganho}</span>${ehNoturno(t) ? " (noite ×2)" : ""}${curou ? " Ele melhorou!" : ""}`;
    $("toast").hidden = false;
    atualizar();
  }
  function confirmarDesfazer() {
    if (!desfazer) return;
    clearTimeout(desfazer.timer);
    desfazer = null;
    $("toast").hidden = true;
  }
  $("toast-desfazer").addEventListener("click", () => {
    if (!desfazer) return;
    estado.lembretes.push(desfazer.lembrete);
    estado.lembretes.sort((a, b) => a.criadoEm - b.criadoEm);
    estado.moedas -= desfazer.ganho;        // devolve as moedas do cocô
    estado.moedasTotal -= desfazer.ganho;
    salvar();
    confirmarDesfazer();
    atualizar();
  });

  /* ----- tela Jogos ----- */
  const JOGOS = [
    { id: "osso", nome: "OSSO VOADOR", desc: "Arraste o dedo e pegue 10 ossos em 25 s.", icone: () => img(SPRITES.osso), iniciar: jogoOsso },
    { id: "caca", nome: "CAÇA-COCÔ", desc: "Toque em 12 cocôs em 20 s.", icone: () => img(SPRITES.coco), iniciar: jogoCaca },
    { id: "memoria", nome: "MEMÓRIA", desc: "Repita a sequência de luzes até a rodada 5.", icone: () => pixelSvg(["AA.VV", "AA.VV", ".....", "GG.YY", "GG.YY"]), iniciar: jogoMemoria },
  ];
  function desenharJogos(t) {
    $("lista-jogos").innerHTML = JOGOS.map(j => {
      const falta = (estado.descanso[j.id] || 0) - t;
      const pronto = falta <= 0;
      return `<li class="painel item">
        <span class="ico-grande">${j.icone()}</span>
        <div class="meio"><p class="texto">${j.nome}</p><p class="meta">${j.desc}</p>
          <p class="meta">${pronto ? '<span class="status-pronto">pronto</span>' : "descansando: " + formatarDuracao(falta)}</p></div>
        <button class="btn roxo pequeno" data-jogar="${j.id}" ${pronto ? "" : "disabled"}>JOGAR</button></li>`;
    }).join("");
  }
  $("lista-jogos").addEventListener("click", e => {
    const btn = e.target.closest("[data-jogar]");
    if (!btn) return;
    const jogo = JOGOS.find(j => j.id === btn.dataset.jogar);
    if ((estado.descanso[jogo.id] || 0) > agora()) return;
    abrirJogo(jogo);
  });

  /* ----- tela Loja ----- */
  function desenharLoja() {
    const fase = faseAtual(estado);
    $("loja-moedas").textContent = estado.moedas;
    $("loja-fase").textContent = fase.nome;

    // os 4 slots do quarto, com o que está em cada um
    $("loja-slots").innerHTML = Object.entries(SLOTS).map(([slot, info]) => {
      const id = estado.itensNoQuarto[slot];
      return `<li class="painel slot"><span class="nome-slot">${info.nome}</span>
        <span class="caixa">${id ? img(sprite("item-" + id), ITENS[id].nome) : '<span class="vazio-slot">vazio</span>'}</span>
        ${id ? `<button data-retirar="${slot}">retirar</button>` : ""}</li>`;
    }).join("");

    // grade de itens
    $("loja-itens").innerHTML = Object.entries(ITENS).map(([id, item]) => {
      const liberado = itemLiberado(estado, id);
      const temDecoracao = estado.itensComprados.includes(id);
      const ondeEsta = slotDoItem(estado, id);
      const preco = `<span class="preco">${ICONE_MOEDA}${item.preco}</span>`;
      let info, botao;
      if (!liberado) {
        const faseItem = FASES.find(f => f.id === item.fase);
        info = `Fase ${faseItem.nome}`;
        botao = `<button class="btn" disabled>${preco}</button>`;
      } else if (item.consumivel) {
        info = `Você tem ${estado.remedios} · cura tristeza e doença`;
        botao = `<button class="btn ambar" data-comprar="${id}" ${estado.moedas < item.preco ? "disabled" : ""}>COMPRAR ${preco}</button>`;
      } else if (!temDecoracao) {
        info = `Vai no ${item.lugar === "chao" ? "chão" : item.lugar}`;
        botao = `<button class="btn ambar" data-comprar="${id}" ${estado.moedas < item.preco ? "disabled" : ""}>COMPRAR ${preco}</button>`;
      } else if (ondeEsta) {
        info = `No quarto: ${SLOTS[ondeEsta].nome}`;
        botao = `<button class="btn" data-retirar="${ondeEsta}">RETIRAR</button>`;
      } else {
        info = "Guardado";
        botao = `<button class="btn roxo" data-colocar="${id}">COLOCAR</button>`;
      }
      return `<li class="painel card-item ${liberado ? "" : "bloqueado"}">
        <span class="vitrine">${img(sprite("item-" + id), item.nome)}
          ${liberado ? "" : `<img class="pix cadeado" src="${sprite("icone-cadeado")}" alt="Bloqueado">`}</span>
        <p class="nome">${item.nome}</p><p class="info">${info}</p>${botao}</li>`;
    }).join("");
  }

  // um único "ouvinte" pra todos os botões da loja
  $("tela-loja").addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    if (b.dataset.comprar) {
      const id = b.dataset.comprar;
      const resultado = comprar(estado, id);
      if (resultado === "ok") {
        salvar();
        mostrarAviso(ITENS[id].consumivel ? "Remédio guardado!" : `${ITENS[id].nome} comprado!`);
        // decoração nova: já oferece pra colocar
        if (!ITENS[id].consumivel) pedirSlot(id);
      }
    } else if (b.dataset.colocar) {
      pedirSlot(b.dataset.colocar);
    } else if (b.dataset.retirar) {
      retirar(estado, b.dataset.retirar);
      salvar();
    }
    atualizar();
  });

  /* COLOCAR: parede e teto só têm um slot (troca direto).
     Itens de chão perguntam: Chão 1 ou Chão 2? */
  function pedirSlot(id) {
    const opcoes = slotsDoItem(id);
    if (opcoes.length === 1) { colocar(estado, id, opcoes[0]); salvar(); atualizar(); return; }
    $("escolher-titulo").textContent = `Onde colocar ${ITENS[id].nome.toLowerCase()}?`;
    $("escolher-opcoes").innerHTML = opcoes.map(slot => {
      const atual = estado.itensNoQuarto[slot];
      return `<button class="btn roxo" data-slot="${slot}">${SLOTS[slot].nome}
        <small>${atual ? (atual === id ? "já está aqui" : "troca: " + ITENS[atual].nome) : "vazio"}</small></button>`;
    }).join("");
    $("escolher-opcoes").onclick = e => {
      const b = e.target.closest("[data-slot]");
      if (!b) return;
      colocar(estado, id, b.dataset.slot);
      salvar();
      $("escolher-slot").close();
      atualizar();
    };
    $("escolher-slot").showModal();
  }
  $("escolher-cancelar").addEventListener("click", () => $("escolher-slot").close());

  // aviso rápido (reaproveita o toast, sem botão de desfazer)
  function mostrarAviso(texto) {
    confirmarDesfazer();
    $("toast-texto").textContent = texto;
    $("toast-desfazer").hidden = true;
    $("toast").hidden = false;
    clearTimeout(mostrarAviso.timer);
    mostrarAviso.timer = setTimeout(() => { $("toast").hidden = true; $("toast-desfazer").hidden = false; }, 2500);
  }

  /* ----- tela Coleção ----- */
  function desenharColecao() {
    const c = estado.colecao;
    // álbum: o que não foi descoberto aparece como silhueta com "?"
    $("album-cocos").innerHTML = ALBUM_COCOS.map(nome => {
      const tem = c.cocos.includes(nome);
      return `<li class="painel figurinha ${tem ? "" : "oculta"}">
        <span class="moldura">${img(sprite(nome), tem ? NOME_COCO[nome] : "não descoberto")}${tem ? "" : '<b class="interrogacao">?</b>'}</span>
        <span>${tem ? NOME_COCO[nome] : "???"}</span></li>`;
    }).join("");
    $("album-cocos-conta").textContent = `${c.cocos.length}/${ALBUM_COCOS.length}`;
    $("album-fases").innerHTML = FASES.map(f => {
      const tem = c.fases.includes(f.id);
      return `<li class="painel figurinha ${tem ? "" : "oculta"}">
        <span class="moldura">${img(sprite("bat-" + f.id), tem ? f.nome : "não descoberto")}${tem ? "" : '<b class="interrogacao">?</b>'}</span>
        <span>${tem ? f.nome : "???"}</span><small>${f.min}+ ideias</small></li>`;
    }).join("");
    $("album-fases-conta").textContent = `${c.fases.length}/${FASES.length}`;
    const linhas = [
      ["Ideias digeridas", estado.totalDigeridas],
      ["Cocôs limpos", estado.cocosLimpos],
      ["Maior sequência", `${estado.sequencia.maior} ${estado.sequencia.maior === 1 ? "dia" : "dias"}`],
      ["Moedas ganhas no total", estado.moedasTotal],
    ];
    $("estatisticas").innerHTML = linhas.map(([nome, valor]) => `<div><dt>${nome}</dt><dd>${valor}</dd></div>`).join("");
  }

  /* ----- atualização geral (roda a cada segundo) ----- */
  function atualizar() {
    const t = agora();
    if (processarDigestao(estado, t, sorteDoProximo()) > 0) salvar(); // saiu cocô novo!
    // abandono: normal → triste → doente → fugiu (calculado pelo tempo que passou)
    const antes = estado.estadoBicho;
    if (atualizarBicho(estado, t) !== antes) { salvar(); ultimaExpressao = ""; }
    descobrirFedidos(estado, t); // cocô que virou fedido entra no álbum
    const evoluiu = verificarEvolucao(estado);
    if (evoluiu) { salvar(); comemorar(evoluiu); }
    verificarDiaria(t);
    $("hud-moedas").textContent = estado.moedas;
    $("hud-sequencia").textContent = estado.sequencia.atual;
    $("hud-noturno").hidden = !ehNoturno(t);
    const n = estado.lembretes.length;
    $("badge").hidden = n === 0;
    $("badge").textContent = n;
    if (telaAtual === "inicio") desenharInicio(t);
    if (telaAtual === "lembretes") desenharLembretes(t);
    if (telaAtual === "jogos") desenharJogos(t);
    if (telaAtual === "loja") desenharLoja();
    if (telaAtual === "colecao") desenharColecao();
  }
  setInterval(atualizar, 1000);

  /* ----- remédio e chamar de volta ----- */
  $("btn-remedio").addEventListener("click", () => {
    if (usarRemedio(estado, agora())) {
      salvar();
      comendoAte = Date.now() + 2000;
      falaComendo = "Ufa! Remédio bom, tô novo!";
      ultimaExpressao = "";
      atualizar();
    }
  });
  $("btn-voltar-moedas").addEventListener("click", () => {
    if (chamarDeVolta(estado, agora(), "moedas")) {
      salvar();
      comendoAte = Date.now() + 2000;
      falaComendo = "Voltei! Senti saudade.";
      ultimaExpressao = "";
      atualizar();
    }
  });
  $("btn-voltar-jogo").addEventListener("click", () => irPara("jogos"));

  /* ----- comemoração de evolução ----- */
  function comemorar(fase) {
    const [w, h] = TAMANHO_MORCEGO[fase.id];
    $("evolucao-sprite").innerHTML = img(sprite(`bat-${fase.id}`), fase.nome);
    $("evolucao-sprite").style.width = w * 4 + "px";
    $("evolucao-sprite").style.height = h * 4 + "px";
    $("evolucao-titulo").textContent = `Evoluiu pra ${fase.nome}!`;
    const novos = itensDaFase(fase.id);
    $("evolucao-itens").innerHTML = novos.length
      ? novos.map(id => `<li>${img(sprite("item-" + id), ITENS[id].nome)}<span>${ITENS[id].nome}</span></li>`).join("")
      : "";
    $("evolucao-texto").textContent = novos.length ? "Itens novos na loja:" : "";
    if ($("diario").open) $("diario").close(); // a comemoração tem prioridade
    if (!$("evolucao").open) $("evolucao").showModal();
  }
  $("evolucao-ok").addEventListener("click", () => { $("evolucao").close(); ultimaExpressao = ""; atualizar(); });
  $("evolucao-loja").addEventListener("click", () => { $("evolucao").close(); irPara("loja"); });

  /* ----- entrada diária: popup na primeira abertura do dia ----- */
  function verificarDiaria(t) {
    const premio = entradaDiaria(estado, t);
    if (!premio) return;
    salvar();
    $("diario-titulo").textContent = premio.dias === 1 ? "Bem-vindo de volta!" : `${premio.dias} dias seguidos!`;
    $("diario-ganho").textContent = premio.ganho;
    $("diario-dica").textContent = (ehNoturno(t) ? "Modo noturno: valeu em dobro! " : "") +
      (premio.dias * REGRAS.diariaPorDia + REGRAS.diariaBase <= REGRAS.diariaMax
        ? "Volte amanhã pra ganhar mais." : "Sequência no máximo!");
    if (!$("diario").open) $("diario").showModal();
  }
  $("diario-ok").addEventListener("click", () => $("diario").close());
  // ao voltar pro app (ex.: estava em segundo plano), recalcula na hora
  document.addEventListener("visibilitychange", () => { if (!document.hidden) atualizar(); });

  /* ----- configurações: backup ----- */
  $("btn-exportar").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(estado, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `batideia-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  });
  $("arq-importar").addEventListener("change", async e => {
    const arquivo = e.target.files[0];
    if (!arquivo) return;
    try {
      const dados = JSON.parse(await arquivo.text());
      if (!validarBackup(dados)) throw new Error("formato");
      if (!confirm("Substituir os dados atuais pelo backup?")) return;
      estado = migrar(dados);
      salvar();
      atualizar();
      alert("Backup importado!");
    } catch (err) {
      alert("Esse arquivo não é um backup do BatIdeia.");
    } finally {
      e.target.value = "";
    }
  });

  /* ----- utilidades ----- */
  function escapar(s) {
    return s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function hash(s) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }

  /* Para testes: forcarRaridade("dourado") faz o PRÓXIMO cocô nascer dourado
     ("comum", "dourado" ou "cosmico"). Depois volta ao sorteio normal. */
  let raridadeForcada = null;
  const NUMERO_DA_SORTE = { cosmico: 0, dourado: 0.04, comum: 0.99 }; // cai na faixa certa do sorteio
  function sorteDoProximo() {
    if (!raridadeForcada) return Math.random;
    // só o primeiro cocô usa a raridade forçada; os seguintes voltam ao sorteio
    return () => { if (!raridadeForcada) return Math.random(); const n = NUMERO_DA_SORTE[raridadeForcada]; raridadeForcada = null; return n; };
  }
  window.forcarRaridade = r => { raridadeForcada = r in NUMERO_DA_SORTE ? r : null; return raridadeForcada; };

  // Para testes: adiantarRelogio(5) pula 5 horas no tempo do jogo
  window.adiantarRelogio = horas => {
    deslocamento += horas * HORA;
    if (debug.ativo) localStorage.setItem(CHAVE_RELOGIO, deslocamento); // o debug lembra o relógio adiantado
    atualizar();
    return new Date(agora()).toLocaleString();
  };

  /* ---------- 5. MINIGAMES ---------- */
  let pararJogo = null; // função que encerra o jogo atual

  function abrirJogo(jogo) {
    $("jogo").hidden = false;
    $("jogo-nome").textContent = jogo.nome;
    $("jogo-info").textContent = "";
    $("jogo-area").innerHTML = "";
    pararJogo = jogo.iniciar($("jogo-area"), $("jogo-info"), (venceu, desempenho) => terminarJogo(jogo, venceu, desempenho));
  }
  function terminarJogo(jogo, venceu, desempenho = 0) {
    if (pararJogo) pararJogo();
    pararJogo = null;
    const t = agora();
    estado.descanso[jogo.id] = t + REGRAS.descansoJogoMs;
    let msg = "Não foi dessa vez. Tente de novo em 20 min!";
    // vencer um minigame chama de volta quem fugiu
    if (venceu && estado.estadoBicho === "fugiu") {
      chamarDeVolta(estado, t, "jogo");
      salvar();
      $("jogo-area").innerHTML = `<div class="painel mensagem"><h2>ELE VOLTOU!</h2>
        <p>O morcego ouviu a festa e voltou pra casa. Cuida bem dele agora!</p>
        <button class="btn ambar largo" id="jogo-ok">OK</button></div>`;
      $("jogo-ok").onclick = fecharJogo;
      return;
    }
    if (venceu) {
      const ganho = aplicarBonus(estado, t);
      const moedas = ganharMoedas(estado, moedasVitoria(desempenho, t));
      msg = (ganho > 0 ? `Digestão adiantada em ${Math.round(ganho / MINUTO)} min!` : "Não tinha ideia digerindo.") +
        `<br><span class="moeda-ganho">${ICONE_MOEDA}+${moedas}</span>${ehNoturno(t) ? " (noite ×2)" : ""}`;
    }
    // jogar (ganhando ou não) conta como cuidado; as moedas foram calculadas antes da cura
    if (cuidar(estado, t)) msg += "<br>Brincar fez bem: ele melhorou!";
    salvar();
    $("jogo-area").innerHTML = `<div class="painel mensagem"><h2>${venceu ? "VITÓRIA!" : "FIM DE JOGO"}</h2>
      <p>${msg}</p><button class="btn ambar largo" id="jogo-ok">OK</button></div>`;
    $("jogo-ok").onclick = fecharJogo;
  }
  function fecharJogo() {
    if (pararJogo) { pararJogo(); pararJogo = null; }
    $("jogo").hidden = true;
    $("jogo-area").innerHTML = "";
    atualizar();
  }
  // Sair no meio do jogo conta como derrota (e entra em descanso), pra não "trapacear"
  $("jogo-sair").addEventListener("click", () => {
    if (pararJogo) {
      const jogo = JOGOS.find(j => j.nome === $("jogo-nome").textContent);
      pararJogo(); pararJogo = null;
      estado.descanso[jogo.id] = agora() + REGRAS.descansoJogoMs;
      salvar();
    }
    fecharJogo();
  });

  /* Jogo 1: OSSO VOADOR — o morcego segue o dedo e pega ossos que caem */
  function jogoOsso(area, info, fim) {
    const META = 10, DURACAO = 25000;
    const canvas = document.createElement("canvas");
    area.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    const W = canvas.width = 120, H = canvas.height = Math.round(120 * area.clientHeight / area.clientWidth);
    ctx.imageSmoothingEnabled = false;
    const imgBat = carregarImagem(sprite(spriteMorcego(faseAtual(estado).id, "feliz")));
    const imgOsso = carregarImagem(SPRITES.osso);
    let batX = W / 2, ossos = [], pegos = 0, inicio = performance.now(), proximo = 0, rodando = true;

    function mover(e) {
      const r = canvas.getBoundingClientRect();
      batX = ((e.clientX - r.left) / r.width) * W;
    }
    canvas.addEventListener("pointerdown", mover);
    canvas.addEventListener("pointermove", mover);

    function quadro(tAgora) {
      if (!rodando) return;
      const passado = tAgora - inicio;
      if (tAgora > proximo) { ossos.push({ x: 6 + Math.random() * (W - 12), y: -6, v: 0.6 + Math.random() * 0.6 }); proximo = tAgora + 700; }
      ctx.fillStyle = "#2B2352"; ctx.fillRect(0, 0, W, H);
      const batY = H - 22;
      ossos = ossos.filter(o => {
        o.y += o.v;
        if (Math.abs(o.x - batX) < 13 && Math.abs(o.y - batY) < 9) { pegos++; return false; }
        ctx.drawImage(imgOsso, Math.round(o.x - 6), Math.round(o.y - 3), 12, 6);
        return o.y < H + 6;
      });
      ctx.drawImage(imgBat, Math.round(batX - 15), batY - 12, 30, 23);
      info.textContent = `${pegos}/${META} · ${Math.ceil((DURACAO - passado) / 1000)}s`;
      if (pegos >= META) return fim(true, 1 - passado / DURACAO); // mais rápido = mais moedas
      if (passado >= DURACAO) return fim(false);
      requestAnimationFrame(quadro);
    }
    requestAnimationFrame(quadro);
    return () => { rodando = false; };
  }

  /* Jogo 2: CAÇA-COCÔ — cocôs aparecem em lugares aleatórios, toque neles */
  function jogoCaca(area, info, fim) {
    const META = 12, DURACAO = 20000;
    let pegos = 0, inicio = Date.now();
    const intervalo = setInterval(() => {
      const passado = Date.now() - inicio;
      info.textContent = `${pegos}/${META} · ${Math.ceil((DURACAO - passado) / 1000)}s`;
      if (passado >= DURACAO) return fim(false);
      const b = document.createElement("button");
      b.className = "alvo";
      b.setAttribute("aria-label", "Cocô");
      b.innerHTML = img(SPRITES.coco);
      b.style.left = Math.random() * (area.clientWidth - 56) + "px";
      b.style.top = Math.random() * (area.clientHeight - 56) + "px";
      b.addEventListener("pointerdown", () => {
        b.remove(); pegos++;
        info.textContent = `${pegos}/${META}`;
        if (pegos >= META) fim(true, 1 - (Date.now() - inicio) / DURACAO);
      });
      area.appendChild(b);
      setTimeout(() => b.remove(), 1200);
    }, 650);
    return () => clearInterval(intervalo);
  }

  /* Jogo 3: MEMÓRIA — repita a sequência de luzes */
  function jogoMemoria(area, info, fim) {
    const RODADAS = 5;
    const cores = ["#FFB547", "#A78BFA", "#4FD1A0", "#FF8FB0"];
    area.innerHTML = `<div class="memoria">${cores.map((c, i) =>
      `<button class="luz" data-luz="${i}" style="background:${c}" aria-label="Luz ${i + 1}"></button>`).join("")}</div>`;
    const luzes = [...area.querySelectorAll(".luz")];
    let sequencia = [], posicao = 0, mostrando = true, ativo = true, tempoResposta = 0, inicioVez = 0;
    const timers = [];

    function acender(i, ms = 400) {
      luzes[i].classList.add("acesa");
      timers.push(setTimeout(() => luzes[i].classList.remove("acesa"), ms));
    }
    function novaRodada() {
      sequencia.push(Math.floor(Math.random() * 4));
      posicao = 0; mostrando = true;
      info.textContent = `Rodada ${sequencia.length}/${RODADAS} · observe`;
      sequencia.forEach((i, n) => timers.push(setTimeout(() => acender(i), 700 + n * 650)));
      timers.push(setTimeout(() => { mostrando = false; inicioVez = Date.now(); info.textContent = `Rodada ${sequencia.length}/${RODADAS} · sua vez`; },
        700 + sequencia.length * 650));
    }
    area.addEventListener("pointerdown", e => {
      const b = e.target.closest("[data-luz]");
      if (!b || mostrando || !ativo) return;
      const i = Number(b.dataset.luz);
      acender(i, 200);
      if (i !== sequencia[posicao]) { ativo = false; return fim(false); }
      posicao++;
      if (posicao === sequencia.length) {
        tempoResposta += Date.now() - inicioVez;
        // desempenho: rapidez pra responder (até ~0,6 s por luz = perfeito, 2 s por luz = mínimo)
        if (sequencia.length >= RODADAS) {
          ativo = false;
          const porLuz = tempoResposta / 15; // 1+2+3+4+5 = 15 luzes no total
          return fim(true, (2000 - porLuz) / 1400);
        }
        mostrando = true;
        timers.push(setTimeout(novaRodada, 600));
      }
    });
    novaRodada();
    return () => { ativo = false; timers.forEach(clearTimeout); };
  }

  // Carrega um sprite pra desenhar no canvas
  function carregarImagem(src) { const i = new Image(); i.src = src; return i; }

  /* ----- painel de debug ----- */
  function montarDebug() {
    $("btn-debug").hidden = false;
    $("btn-debug").addEventListener("click", () => { atualizarDebug(); $("debug").showModal(); });
    $("debug-fechar").addEventListener("click", () => $("debug").close());
    $("debug-fase").innerHTML = FASES.map(f => `<option value="${f.id}">${f.nome} (${f.min}+)</option>`).join("");
    $("debug-humor").innerHTML = '<option value="">automático</option>' + HUMORES.map(h => `<option>${h}</option>`).join("");

    $("debug").addEventListener("click", e => {
      const acao = e.target.closest("[data-debug]");
      if (!acao) return;
      const t = agora();
      switch (acao.dataset.debug) {
        case "moedas": estado.moedas += 100; break;            // não conta nas estatísticas
        case "hora": window.adiantarRelogio(1); break;
        case "dia": window.adiantarRelogio(24); break;
        case "zerar": deslocamento = 0; localStorage.removeItem(CHAVE_RELOGIO); break;
        case "digerir": estado.ideias.forEach(i => { i.fim = t; }); break; // tudo pronto agora
        case "fase": {
          const fase = FASES.find(f => f.id === $("debug-fase").value);
          estado.totalDigeridas = fase.min; // a evolução (e a comemoração) acontece no atualizar()
          $("debug").close();
          break;
        }
        case "raridade": window.forcarRaridade($("debug-raridade").value); break;
        case "bicho":
          estado.estadoBicho = $("debug-bicho").value;
          Object.assign(estado.bicho, { desde: t, ruimDesde: null, sujoDesde: null, checado: t });
          break;
      }
      salvar();
      ultimaExpressao = "";
      atualizar();
      atualizarDebug();
    });
    $("debug-humor").addEventListener("change", e => { debug.humor = e.target.value || null; ultimaExpressao = ""; atualizar(); });
  }
  function atualizarDebug() {
    const fase = faseAtual(estado);
    $("debug-info").innerHTML = `Relógio: ${new Date(agora()).toLocaleString()}<br>
      Fase: ${fase.nome} · digeridas: ${estado.totalDigeridas}<br>
      Moedas: ${estado.moedas} · próxima raridade: ${raridadeForcada || "sorteio"}<br>
      Bicho: ${estado.estadoBicho} desde ${new Date(estado.bicho.desde).toLocaleString()}`;
    $("debug-bicho").value = estado.estadoBicho;
    $("debug-fase").value = fase.id;
  }

  /* ---------- 6. INICIALIZAÇÃO ---------- */
  if (debug.ativo) montarDebug();
  // Modo demonstração: abra index.html?demo pra preencher com dados de exemplo
  if (new URLSearchParams(location.search).has("demo")) {
    const t = agora();
    estado = estadoNovo(t);
    alimentar(estado, "revisar o orçamento", t - 50 * MINUTO, "trabalho");
    alimentar(estado, "estudar capítulo 3 de cálculo", t - 20 * MINUTO, "estudo");
    estado.lembretes = [
      { id: "d1", texto: "comprar ração do gato", tipo: "livre", criadoEm: t - 30 * HORA },
      { id: "d2", texto: "app que traduz miado", tipo: "maluca", raridade: "dourado", criadoEm: t - 3 * HORA },
      { id: "d3", texto: "renovar passaporte", tipo: "trabalho", raridade: "comum", criadoEm: t - 50 * HORA },
    ];
    estado.lembretes[0].raridade = "comum";
    estado.moedas = estado.moedasTotal = 135;
    estado.totalDigeridas = 26; // fase Vampiro: libera quase tudo na loja
    estado.faseVista = "vampiro"; // sem comemoração no demo
    estado.cocosLimpos = 23;
    estado.colecao = { cocos: ["coco-comum", "coco-estudo", "coco-trabalho", "coco-maluca", "coco-dourado", "coco-fedido"],
      fases: ["filhote", "morcego", "vampiro"] };
    estado.itensComprados = ["planta", "quadro", "bola-disco", "sofa-caixao", "vela"];
    estado.itensNoQuarto = { parede: "quadro", teto: "bola-disco", chao1: "planta", chao2: "sofa-caixao" };
    estado.sequencia = { atual: 3, maior: 3, ultimoDia: diaDe(t) };
    estado.descanso.memoria = t + 12 * MINUTO;
    if (location.hash) irPara(location.hash.slice(1));
  }
  atualizar();
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js"));
  }
}
