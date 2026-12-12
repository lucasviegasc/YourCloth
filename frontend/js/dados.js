/* ==========================================================
   dados.js — CONSTANTES DA INTERFACE do YourCloth

   Aqui ficam só valores de apresentação (cores, emojis, categorias
   e bairros padrão). Lojas, produtos, avaliações e pedidos NÃO ficam
   mais neste arquivo: vêm do banco de dados pela API (veja api.js).
   Os dados fictícios de demonstração agora estão em database/seed.sql.

   REGIOES, CATEGORIAS e FRETE_ENTREGA são valores iniciais: ao abrir
   cada página, carregarReferencias() troca por os que estão no servidor.
   ========================================================== */

// Taxa de entrega fixa e fictícia (em reais) cobrada por loja.
var FRETE_ENTREGA = 8;

// Regiões (bairros) atendidas pelo protótipo.
// As coordenadas são APROXIMADAS e servem só para o GPS escolher
// a região mais próxima. Não são medidas reais dos bairros.
var REGIOES = [
  { id: "centro",   nome: "Centro",   lat: -1.0536, lon: -46.7656 },
  { id: "riozinho", nome: "Riozinho", lat: -1.0620, lon: -46.7580 },
  { id: "aldeia",   nome: "Aldeia",   lat: -1.0450, lon: -46.7760 },
  { id: "taira",    nome: "Taíra",    lat: -1.0700, lon: -46.7800 }
];

// Categorias de roupa (suposição nossa: o artigo não lista categorias).
var CATEGORIAS = [
  "Blusas e Camisetas", "Vestidos", "Calças", "Shorts e Saias",
  "Casacos", "Calçados", "Acessórios", "Infantil"
];

// Emoji usado como "foto" quando a loja não escolhe um.
var EMOJI_CATEGORIA = {
  "Blusas e Camisetas": "👕", "Vestidos": "👗", "Calças": "👖",
  "Shorts e Saias": "🩳", "Casacos": "🧥", "Calçados": "👟",
  "Acessórios": "👜", "Infantil": "🧸"
};

// Cores de produto (o nome aparece sempre em texto, nunca só a cor).
var CORES = [
  { nome: "Preto",    hex: "#222222" }, { nome: "Branco",   hex: "#ffffff" },
  { nome: "Azul",     hex: "#2f5d9e" }, { nome: "Vermelho", hex: "#b3261e" },
  { nome: "Verde",    hex: "#3f7d4e" }, { nome: "Bege",     hex: "#d8c3a5" },
  { nome: "Rosa",     hex: "#e58fa8" }, { nome: "Cinza",    hex: "#8a8a8a" },
  { nome: "Marrom",   hex: "#6b4a2f" }
];

// Cores de fundo claras para os "placeholders" de foto.
var FUNDOS = ["#f2d6c4", "#d9e4d0", "#d6dbea", "#efe2b8", "#e8cfd8", "#cfe3e0"];
