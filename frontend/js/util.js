/* ==========================================================
   util.js — FUNÇÕES COMPARTILHADAS pelas três páginas

   Aqui ficam as funções que o login, o cliente e a loja usam:
   guardar/ler dados, formatar preço e data, buscar itens.

   Ordem dos scripts nas páginas:
     config.js -> util.js -> api.js -> dados.js -> app-*.js

   INTEGRAÇÃO COM O SERVIDOR: os dados do negócio (lojas, produtos,
   pedidos...) agora vêm da API e ficam numa memória (cacheServidor).
   lerDado() lê dela com o MESMO formato de antes, então as funções que
   desenham as telas continuam iguais. Só o que é preferência local
   (região escolhida, sessão) segue no localStorage.
   ========================================================== */

// Todas as chaves do localStorage começam com este prefixo.
// Assim o "reset" apaga só o que é do YourCloth.
var PREFIXO = "yourcloth_";

// Etapas de um pedido, na ordem em que acontecem.
var STATUS_ORDEM = ["aguardando", "confirmado", "preparando", "saiu", "entregue"];

// Texto amigável de cada status (o que o usuário lê na tela).
var NOMES_STATUS = {
  aguardando: "Aguardando a loja",
  confirmado: "Confirmado",
  preparando: "Preparando",
  saiu: "Saiu para entrega",
  entregue: "Entregue",
  recusado: "Recusado pela loja"
};

// Nome do status. Na retirada, "saiu" vira "Pronto para retirada" e
// "entregue" vira "Retirado", porque ninguém sai para entregar.
function nomeDoStatus(status, entrega) {
  if (entrega === "retirada") {
    if (status === "saiu") { return "Pronto para retirada"; }
    if (status === "entregue") { return "Retirado"; }
  }
  return NOMES_STATUS[status];
}

// Próximo status depois do atual (ou null se já terminou/foi recusado).
function proximoStatus(status) {
  var posicao = STATUS_ORDEM.indexOf(status);
  if (posicao === -1 || posicao === STATUS_ORDEM.length - 1) { return null; }
  return STATUS_ORDEM[posicao + 1];
}

// "centro" -> "Centro" (procura na lista REGIOES do dados.js).
function nomeDaRegiao(id) {
  for (var i = 0; i < REGIOES.length; i++) {
    if (REGIOES[i].id === id) { return REGIOES[i].nome; }
  }
  return id;
}

// Se o navegador bloquear o localStorage (acontece em alguns modos
// privados ou com file://), guardamos na memória só para a página
// continuar funcionando. Nesse caso os dados somem ao recarregar.
var memoria = {};

// ---------- localStorage ----------

// Chaves cujos dados pertencem ao SERVIDOR (banco de dados). Ficam em memória
// (cacheServidor) e são preenchidas pelas chamadas à API (ver api.js).
var CHAVES_SERVIDOR = ["lojas", "produtos", "avaliacoes", "pedidos", "favoritos",
  "notificacoes", "carrinho", "pontosCategorias"];
var cacheServidor = {};

// Guarda na memória o que veio da API (não grava nada no servidor).
function guardarCache(chave, valor) { cacheServidor[chave] = valor; }

// Lê um valor salvo. Se não existir (ou der erro), devolve o "padrão".
function lerDado(chave, padrao) {
  if (CHAVES_SERVIDOR.indexOf(chave) !== -1) {
    return (chave in cacheServidor) ? cacheServidor[chave] : padrao;
  }
  try {
    var texto = localStorage.getItem(PREFIXO + chave);
    if (texto === null) { return padrao; }
    return JSON.parse(texto); // o localStorage só guarda texto, então convertemos de volta
  } catch (erro) {
    return (chave in memoria) ? memoria[chave] : padrao;
  }
}

// Salva um valor. JSON.stringify transforma objetos/listas em texto.
function salvarDado(chave, valor) {
  if (CHAVES_SERVIDOR.indexOf(chave) !== -1) {
    // Dado do servidor: a gravação é feita por uma chamada à API, não aqui.
    console.error("salvarDado('" + chave + "'): use a API para gravar este dado.");
    return;
  }
  try {
    localStorage.setItem(PREFIXO + chave, JSON.stringify(valor));
  } catch (erro) {
    memoria[chave] = valor;
  }
}

// Apaga uma chave só.
function apagarDado(chave) {
  try { localStorage.removeItem(PREFIXO + chave); } catch (erro) { /* sem localStorage */ }
  delete memoria[chave];
}

// Botão "Resetar dados de demonstração" (só existe quando o servidor roda com
// ENABLE_DEMO=true): o SERVIDOR recarrega os dados fictícios e aqui limpamos o que
// é local. Devolve uma Promise (a chamada à API é assíncrona).
function resetarDados() {
  return api.post("/demo/resetar").then(function () {
    var chaves = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var nome = localStorage.key(i);
        if (nome.indexOf(PREFIXO) === 0) { chaves.push(nome); }
      }
      chaves.forEach(function (nome) { localStorage.removeItem(nome); });
    } catch (erro) { /* sem localStorage */ }
    memoria = {};
    cacheServidor = {};
  });
}

// ---------- Sessão (quem está logado) ----------
// Guardamos o tipo ("cliente" ou "loja"), nome/e-mail e o TOKEN (JWT) que o
// servidor devolveu no login. A senha nunca é guardada.
// Cada perfil tem a sua própria chave: assim dá para ficar logado como
// cliente numa aba e como loja em outra (ótimo para a demonstração).
function lerSessao(tipo) { return lerDado("sessao_" + tipo, null); }
function salvarSessao(sessao) { salvarDado("sessao_" + sessao.tipo, sessao); }

// encerrarSessao("cliente") sai só do cliente; sem argumento sai dos dois.
function encerrarSessao(tipo) {
  if (tipo) { apagarDado("sessao_" + tipo); return; }
  apagarDado("sessao_cliente");
  apagarDado("sessao_loja");
}

// ---------- Formatação ----------

// 129.9 -> "R$ 129,90"
function formatarPreco(valor) {
  return "R$ " + Number(valor).toFixed(2).replace(".", ",");
}

// Milissegundos -> "21/10 às 14:30"
function formatarData(ms) {
  var d = new Date(ms);
  var dia = ("0" + d.getDate()).slice(-2);
  var mes = ("0" + (d.getMonth() + 1)).slice(-2);
  var hora = ("0" + d.getHours()).slice(-2);
  var min = ("0" + d.getMinutes()).slice(-2);
  return dia + "/" + mes + " às " + hora + ":" + min;
}

// Quanto tempo faz: "há 5 h", "há 2 dias".
function tempoAtras(ms) {
  var horas = Math.round((Date.now() - ms) / 3600000);
  if (horas < 1) { return "agora há pouco"; }
  if (horas < 24) { return "há " + horas + " h"; }
  var dias = Math.round(horas / 24);
  return "há " + dias + (dias === 1 ? " dia" : " dias");
}

// 4 -> "★★★★☆" (as estrelas são texto, então leitor de tela entende
// quando colocamos também a nota em número ao lado).
function estrelas(nota) {
  var cheias = Math.round(nota);
  return "★★★★★".slice(0, cheias) + "☆☆☆☆☆".slice(0, 5 - cheias);
}

// IMPORTANTE: usamos innerHTML para desenhar a tela. Se um texto digitado
// pelo usuário tiver "<" ou ">", o navegador poderia rodá-lo como HTML.
// Esta função troca esses símbolos por versões seguras.
function escaparHtml(texto) {
  return String(texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ---------- Listas e buscas ----------

// Acha o item de uma lista que tem o id pedido.
function buscarPorId(lista, id) {
  for (var i = 0; i < lista.length; i++) {
    if (lista[i].id === Number(id)) { return lista[i]; }
  }
  return null;
}

// Próximo id livre: o maior que existe + 1.
function proximoId(lista, minimo) {
  var maior = minimo || 0;
  lista.forEach(function (item) { if (item.id > maior) { maior = item.id; } });
  return maior + 1;
}

// Preço que vale agora (o promocional, se houver).
function precoAtual(produto) {
  return produto.precoPromo ? produto.precoPromo : produto.preco;
}

// Média das notas de um produto (0 se ainda não tem avaliações).
// O servidor já calcula a média e manda no campo "media" de cada produto.
function mediaProduto(produtoId) {
  var produto = buscarPorId(lerDado("produtos", []), produtoId);
  return produto && produto.media ? produto.media : 0;
}

// Emoji do produto (usa o da categoria se a loja não escolheu um).
function emojiDoProduto(produto) {
  return produto.emoji || EMOJI_CATEGORIA[produto.categoria] || "👕";
}

// Distância aproximada entre dois pontos (em km) — fórmula simples
// que serve para escolher o bairro mais perto do GPS.
function distanciaKm(lat1, lon1, lat2, lon2) {
  var dLat = (lat2 - lat1) * 111;
  var dLon = (lon2 - lon1) * 111 * Math.cos(lat1 * Math.PI / 180);
  return Math.sqrt(dLat * dLat + dLon * dLon);
}

// (As notificações agora são criadas pelo SERVIDOR quando algo acontece:
//  pedido enviado, mudança de status, produto novo ou promoção de loja favorita.)

// ---------- Mensagem rápida na tela (avisa sem usar alert) ----------
// Precisa existir um <div id="aviso" role="status" aria-live="polite"> na página.
function mostrarAviso(texto) {
  var caixa = document.querySelector("#aviso");
  if (!caixa) { return; }
  caixa.textContent = texto;
  caixa.classList.add("visivel");
  clearTimeout(mostrarAviso.temporizador);
  mostrarAviso.temporizador = setTimeout(function () { caixa.classList.remove("visivel"); }, 2800);
}
