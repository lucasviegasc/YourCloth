/* ==========================================================
   app-loja.js — lógica do painel da loja parceira (loja.html)

   A loja faz quatro coisas aqui:
     1. Pedidos: confirmar, recusar e avançar o status (RF5)
     2. Catálogo: criar, editar e excluir produtos (RF2)
     3. Métricas: vendas, mais vendidos e conversão (RF10)
     4. Minha loja: dados e reset da demonstração

   Cliente e loja conversam com o MESMO servidor (API). Por isso, quando a
   loja muda o status de um pedido, o cliente vê a mudança (ele consulta o
   servidor a cada 10 s).

   INTEGRAÇÃO COM A API: antes de desenhar cada tela, irPara() busca no
   servidor o que ela precisa e guarda no cache (memória, ver util.js);
   as funções "desenhar..." continuam iguais às do protótipo. O servidor só
   entrega e altera dados da loja do lojista logado.
   ========================================================== */

api.perfil = "loja";

var sessao = lerSessao("loja");
var lojaId = sessao ? sessao.lojaId : null;
var telaAtual = "";
var filtroPedidos = "novos";
var produtoEditandoId = null;   // null = criando produto novo

// Status que contam como venda: a loja já aceitou o pedido.
var STATUS_DE_VENDA = ["confirmado", "preparando", "saiu", "entregue"];

function minhaLoja() {
  return buscarPorId(lerDado("lojas", []), lojaId);
}

// ======================================================================
// NAVEGAÇÃO
// ======================================================================
function mostrarTela(nome) {
  document.querySelectorAll("#conteudo > .tela").forEach(function (secao) { secao.hidden = true; });
  var atual = document.querySelector("#tela-" + nome);
  atual.hidden = false;
  telaAtual = nome;

  // "form" faz parte do catálogo, então o botão Catálogo continua marcado.
  var menu = nome === "form" ? "catalogo" : nome;
  document.querySelectorAll(".menu-item").forEach(function (botao) {
    if (botao.dataset.ir === menu) { botao.setAttribute("aria-current", "page"); }
    else { botao.removeAttribute("aria-current"); }
  });

  document.querySelector("#conteudo").scrollTop = 0;
  var titulo = atual.querySelector("h2");
  if (titulo) {
    titulo.setAttribute("tabindex", "-1");
    titulo.focus({ preventScroll: true });
  }
}

// ---------- Carregamento de dados (API -> cache) ----------
async function carregarLoja() {
  var loja = await api.get("/lojista/loja");
  guardarCache("lojas", [loja]);   // minhaLoja() procura aqui, como no protótipo
  lojaId = loja.id;
}
async function carregarPedidos(silencioso) {
  guardarCache("pedidos", await api.get("/lojista/pedidos", { silencioso: silencioso }));
}
async function carregarProdutos() { guardarCache("produtos", await api.get("/lojista/produtos")); }

var metricasAtuais = null;
async function carregarMetricas() {
  // tz = diferença para UTC do navegador: o servidor usa para decidir o "dia" de cada venda.
  metricasAtuais = await api.get("/lojista/metricas?tz=" + new Date().getTimezoneOffset());
}

async function carregarDadosDaTela(nome) {
  if (nome === "pedidos") { await carregarPedidos(); }
  else if (nome === "catalogo") { await carregarProdutos(); }
  else if (nome === "metricas") { await Promise.all([carregarMetricas(), carregarPedidos()]); }
  else if (nome === "perfil") { await carregarLoja(); }
}

var navegacaoAtual = 0;

async function irPara(nome) {
  var minhaNavegacao = ++navegacaoAtual;
  try {
    await carregarDadosDaTela(nome);
  } catch (falha) {
    mostrarAviso(falha.message); // segue com o que já está em memória
  }
  if (minhaNavegacao !== navegacaoAtual) { return; } // o lojista foi para outra tela
  mostrarTela(nome);
  if (nome === "pedidos") { desenharPedidos(); }
  else if (nome === "catalogo") { desenharCatalogo(); }
  else if (nome === "form") { desenharFormulario(); }
  else if (nome === "metricas") { desenharMetricas(); }
  else if (nome === "perfil") { desenharPerfil(); }
  atualizarContadorPedidos();
}

// Bolinha com a quantidade de pedidos esperando resposta da loja.
function atualizarContadorPedidos() {
  var novos = pedidosDaLoja().filter(function (p) { return p.status === "aguardando"; }).length;
  var bolinha = document.querySelector("#contadorPedidos");
  bolinha.hidden = novos === 0;
  bolinha.textContent = novos;
  bolinha.setAttribute("aria-label", novos + " pedidos novos");
}

// ======================================================================
// 1. PEDIDOS RECEBIDOS (RF5)
// ======================================================================
function pedidosDaLoja() {
  return lerDado("pedidos", []).filter(function (p) { return p.lojaId === lojaId; });
}

// Cada filtro mostra um grupo de status.
function passaNoFiltro(pedido) {
  if (filtroPedidos === "novos") { return pedido.status === "aguardando"; }
  if (filtroPedidos === "andamento") { return ["confirmado", "preparando", "saiu"].indexOf(pedido.status) !== -1; }
  if (filtroPedidos === "concluidos") { return pedido.status === "entregue" || pedido.status === "recusado"; }
  return true;
}

function classeDoStatus(status) {
  if (status === "entregue") { return "selo-verde"; }
  if (status === "recusado") { return "selo-vermelho"; }
  return "selo-neutro";
}

var NOMES_PAGAMENTO = { cartao: "Cartão", pix: "PIX", boleto: "Boleto" };

// Botões que a loja pode usar em cada status.
function botoesDoPedido(pedido) {
  if (pedido.status === "aguardando") {
    return `<button type="button" class="botao botao-pequeno" data-confirmar="${pedido.id}">Confirmar</button>
            <button type="button" class="botao-perigo botao-pequeno" data-recusar="${pedido.id}">Recusar</button>`;
  }
  var proximo = proximoStatus(pedido.status);
  if (proximo) {
    return `<button type="button" class="botao-destaque botao-pequeno" data-avancar="${pedido.id}">Avançar status → ${nomeDoStatus(proximo, pedido.entrega)}</button>`;
  }
  return "";
}

function desenharPedidos() {
  document.querySelectorAll("[data-filtro]").forEach(function (botao) {
    botao.setAttribute("aria-pressed", botao.dataset.filtro === filtroPedidos);
  });
  var lista = pedidosDaLoja().filter(passaNoFiltro);
  lista.sort(function (a, b) { return b.criadoEm - a.criadoEm; });

  document.querySelector("#listaPedidosLoja").innerHTML = lista.map(function (p) {
    var itens = p.itens.map(function (i) {
      return `<li>${i.qtd}× ${escaparHtml(i.nome)} <span class="suave">(${escaparHtml(i.tamanho)}, ${escaparHtml(i.cor)})</span></li>`;
    }).join("");
    var destino = p.entrega === "entrega"
      ? "🛵 Entregar em: " + escaparHtml(p.endereco)
      : "🏬 O cliente vai retirar na loja";
    return `<article class="cartao pedido-loja">
      <div class="linha"><strong>Pedido #${p.id} · ${escaparHtml(p.cliente)}</strong>
        <span class="selo ${classeDoStatus(p.status)}">${nomeDoStatus(p.status, p.entrega)}</span></div>
      <ul style="margin:0;padding-left:18px">${itens}</ul>
      <p>${destino}</p>
      <p class="suave">${NOMES_PAGAMENTO[p.pagamento] || ""} (simulado) · ${formatarPreco(p.total)} · ${formatarData(p.criadoEm)}</p>
      <div class="acoes">${botoesDoPedido(p)}</div>
    </article>`;
  }).join("") || '<p class="vazio">Nenhum pedido nesta lista.</p>';
}

// Muda o status do pedido. O servidor confere se a mudança é permitida, registra no
// histórico, devolve as peças ao estoque se for recusa e avisa o cliente.
async function mudarStatus(pedidoId, novoStatus) {
  try {
    var atualizado = await api.patch("/lojista/pedidos/" + pedidoId + "/status", { status: novoStatus });
    guardarCache("pedidos", lerDado("pedidos", []).map(function (p) { return p.id === atualizado.id ? atualizado : p; }));
    mostrarAviso("Pedido #" + atualizado.id + ": " + nomeDoStatus(novoStatus, atualizado.entrega));
  } catch (falha) {
    mostrarAviso(falha.message);
    try { await carregarPedidos(); } catch (semRede) { /* mantém o que já tinha */ }
  }
  desenharPedidos();
  atualizarContadorPedidos();
}

// ======================================================================
// 2. CATÁLOGO (RF2): criar, editar e excluir produtos
// ======================================================================
function produtosDaLoja() {
  return lerDado("produtos", []).filter(function (p) { return p.lojaId === lojaId; });
}

function desenharCatalogo() {
  var lista = produtosDaLoja();
  lista.sort(function (a, b) { return b.criadoEm - a.criadoEm; });
  document.querySelector("#listaCatalogo").innerHTML = lista.map(function (p) {
    var preco = p.precoPromo
      ? `<span class="preco">${formatarPreco(p.precoPromo)}</span> <span class="preco-antigo">${formatarPreco(p.preco)}</span> <span class="selo">Promoção</span>`
      : `<span class="preco">${formatarPreco(p.preco)}</span>`;
    var estoque = p.estoque <= 0 ? '<span class="selo selo-vermelho">Esgotado</span>' : '<span class="suave">Estoque: ' + p.estoque + "</span>";
    return `<article class="cartao linha-produto">
      <span class="mini-foto" style="background:${escaparHtml(p.fundo)}" aria-hidden="true">${escaparHtml(emojiDoProduto(p))}</span>
      <div class="dados">
        <strong>${escaparHtml(p.nome)}</strong>
        <div>${preco}</div>
        <div>${estoque}</div>
        <div class="acoes" style="margin-top:6px">
          <button type="button" class="botao-secundario botao-pequeno" data-editar="${p.id}" aria-label="Editar ${escaparHtml(p.nome)}">Editar</button>
          <button type="button" class="botao-perigo botao-pequeno" data-excluir="${p.id}" aria-label="Excluir ${escaparHtml(p.nome)}">Excluir</button>
        </div>
      </div></article>`;
  }).join("") || '<p class="vazio">Sua loja ainda não tem produtos. Toque em "+ Novo produto".</p>';
}

async function excluirProduto(produtoId) {
  var produto = buscarPorId(lerDado("produtos", []), produtoId);
  if (!produto) { return; }
  if (!window.confirm('Excluir "' + produto.nome + '"? Isso não pode ser desfeito.')) { return; }
  try {
    await api.del("/lojista/produtos/" + produtoId);
    await carregarProdutos();
    mostrarAviso("Produto excluído.");
  } catch (falha) {
    mostrarAviso(falha.message);
  }
  desenharCatalogo();
}

// ---------- Formulário de produto (criar e editar) ----------
var EMOJIS_PRODUTO = ["", "👕", "👚", "👗", "👖", "🧥", "🩳", "👟", "👜", "🧢", "🧸", "🥻", "🎽", "🩴"];

// Preenche selects/checkboxes e, se estiver editando, os valores do produto.
function desenharFormulario() {
  limparErrosFormulario();
  var produto = produtoEditandoId === null ? null : buscarPorId(lerDado("produtos", []), produtoEditandoId);

  document.querySelector("#tituloForm").textContent = produto ? "Editar produto" : "Novo produto";
  document.querySelector("#pfCategoria").innerHTML = CATEGORIAS.map(function (c) {
    return `<option>${escaparHtml(c)}</option>`;
  }).join("");
  document.querySelector("#pfEmoji").innerHTML = EMOJIS_PRODUTO.map(function (e) {
    return `<option value="${e}">${e === "" ? "Automático (pela categoria)" : e}</option>`;
  }).join("");
  document.querySelector("#pfCores").innerHTML = CORES.map(function (cor) {
    return `<label class="caixa-cor"><input type="checkbox" name="cor" value="${escaparHtml(cor.nome)}">
      <span class="amostra" style="background:${cor.hex}" aria-hidden="true"></span>${escaparHtml(cor.nome)}</label>`;
  }).join("");

  document.querySelector("#pfNome").value = produto ? produto.nome : "";
  document.querySelector("#pfCategoria").value = produto ? produto.categoria : CATEGORIAS[0];
  document.querySelector("#pfPreco").value = produto ? produto.preco : "";
  document.querySelector("#pfPromo").value = produto && produto.precoPromo ? produto.precoPromo : "";
  document.querySelector("#pfEstoque").value = produto ? produto.estoque : "";
  document.querySelector("#pfTamanhos").value = produto ? produto.tamanhos.join(", ") : "";
  document.querySelector("#pfEmoji").value = produto ? (produto.emoji || "") : "";
  document.querySelector("#pfDescricao").value = produto ? produto.descricao : "";
  document.querySelectorAll('#pfCores input[name="cor"]').forEach(function (caixa) {
    caixa.checked = produto ? produto.cores.indexOf(caixa.value) !== -1 : false;
  });
}

function mostrarErroForm(idCampo, mensagem) {
  document.querySelector("#" + idCampo + "Erro").textContent = mensagem;
  var campo = document.querySelector("#" + idCampo);
  if (campo) { campo.setAttribute("aria-invalid", "true"); }
}

function limparErrosFormulario() {
  document.querySelectorAll("#formProduto .erro").forEach(function (s) { s.textContent = ""; });
  document.querySelectorAll("#formProduto [aria-invalid]").forEach(function (c) { c.removeAttribute("aria-invalid"); });
}

// "p" -> "P", "unico" -> "Único"; o resto fica como foi digitado.
function normalizarTamanho(texto) {
  var maiusculo = texto.toUpperCase();
  if (["P", "M", "G", "GG"].indexOf(maiusculo) !== -1) { return maiusculo; }
  if (maiusculo === "ÚNICO" || maiusculo === "UNICO") { return "Único"; }
  return texto;
}

// Campo do servidor -> id do campo no formulário (para mostrar o erro no lugar certo).
var CAMPOS_PRODUTO = { nome: "pfNome", preco: "pfPreco", precoPromo: "pfPromo", estoque: "pfEstoque",
                       tamanhos: "pfTamanhos", cores: "pfCores", descricao: "pfDescricao" };

async function salvarProduto(evento) {
  evento.preventDefault();
  limparErrosFormulario();
  var primeiro = null;
  function falhou(id, msg) { mostrarErroForm(id, msg); if (!primeiro) { primeiro = id; } }

  var nome = document.querySelector("#pfNome").value.trim();
  var preco = parseFloat(document.querySelector("#pfPreco").value);
  var textoPromo = document.querySelector("#pfPromo").value.trim();
  var promo = textoPromo === "" ? null : parseFloat(textoPromo);
  var textoEstoque = document.querySelector("#pfEstoque").value.trim();
  var estoque = parseInt(textoEstoque, 10);
  var descricao = document.querySelector("#pfDescricao").value.trim();

  // Tamanhos: "P, M, G" -> ["P","M","G"] (sem repetir, sem vazios).
  var tamanhos = [];
  document.querySelector("#pfTamanhos").value.split(",").forEach(function (parte) {
    var tamanho = normalizarTamanho(parte.trim());
    if (tamanho && tamanhos.indexOf(tamanho) === -1) { tamanhos.push(tamanho); }
  });
  var cores = [];
  document.querySelectorAll('#pfCores input[name="cor"]:checked').forEach(function (c) { cores.push(c.value); });

  if (nome.length < 3) { falhou("pfNome", "Digite o nome do produto (mín. 3 letras)."); }
  if (isNaN(preco) || preco <= 0) { falhou("pfPreco", "Informe um preço maior que zero."); }
  if (promo !== null && (isNaN(promo) || promo <= 0 || (!isNaN(preco) && promo >= preco))) {
    falhou("pfPromo", "A promoção deve ser menor que o preço.");
  }
  if (textoEstoque === "" || isNaN(estoque) || estoque < 0) { falhou("pfEstoque", "Informe o estoque (0 ou mais)."); }
  if (tamanhos.length === 0) { falhou("pfTamanhos", "Informe ao menos um tamanho, como P, M, G."); }
  if (cores.length === 0) { mostrarErroForm("pfCores", "Marque ao menos uma cor."); if (!primeiro) { primeiro = "pfCores"; } }
  if (descricao.length < 10) { falhou("pfDescricao", "Descreva o produto (mín. 10 letras)."); }

  if (primeiro) {
    var foco = document.querySelector("#" + primeiro) || document.querySelector("#pfCores input");
    foco.focus();
    return;
  }

  // Os avisos aos clientes que favoritaram a loja (produto novo ou promoção, RF9)
  // são criados pelo servidor.
  var dados = {
    nome: nome, categoria: document.querySelector("#pfCategoria").value, preco: preco,
    precoPromo: promo, estoque: estoque, tamanhos: tamanhos, cores: cores,
    emoji: document.querySelector("#pfEmoji").value, descricao: descricao
  };
  try {
    if (produtoEditandoId === null) {
      await api.post("/lojista/produtos", dados);
      mostrarAviso("Produto criado!");
    } else {
      await api.put("/lojista/produtos/" + produtoEditandoId, dados);
      mostrarAviso("Produto atualizado!");
    }
    irPara("catalogo");
  } catch (falha) {
    var detalhe = falha.detalhes && falha.detalhes[0];
    if (detalhe && CAMPOS_PRODUTO[detalhe.campo]) { mostrarErroForm(CAMPOS_PRODUTO[detalhe.campo], detalhe.mensagem); }
    else { mostrarAviso(falha.message); }
  }
}

// ======================================================================
// 3. MÉTRICAS (RF10) — calculadas pelo servidor (GET /lojista/metricas) a partir dos pedidos
// ======================================================================
function desenharMetricas() {
  var m = metricasAtuais;
  if (!m) { return; }

  function cartao(valor, rotulo) {
    return `<div class="metrica"><div class="valor">${valor}</div><div class="rotulo">${rotulo}</div></div>`;
  }
  document.querySelector("#resumoMetricas").innerHTML =
    cartao(formatarPreco(m.vendas), "Vendas (pedidos aceitos)") +
    cartao(m.pedidosAceitos, "Pedidos aceitos") +
    cartao(formatarPreco(m.ticketMedio), "Ticket médio") +
    cartao(m.conversao.toFixed(1).replace(".", ",") + "%", "Conversão (pedidos ÷ visualizações)") +
    cartao(m.visualizacoes, "Visualizações de produtos") +
    cartao(m.notaMedia > 0 ? m.notaMedia.toFixed(1).replace(".", ",") + " ★" : "—", "Avaliação média");

  desenharGraficoVendas(m.vendasPorDia);
  desenharRanking(m.maisVendidos);
}

// Gráfico de barras feito só com <div> e CSS: a altura de cada barra
// é a proporção do valor do dia em relação ao maior dia.
// "dias" vem do servidor: [{ data, dow (0 = domingo), total }] dos últimos 7 dias.
function desenharGraficoVendas(dados) {
  var nomesDias = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  var dias = dados.map(function (d, posicao) {
    return { nome: posicao === dados.length - 1 ? "hoje" : nomesDias[d.dow], total: d.total };
  });
  var maior = 0;
  dias.forEach(function (d) { if (d.total > maior) { maior = d.total; } });

  document.querySelector("#graficoVendas").innerHTML = dias.map(function (d) {
    var altura = maior > 0 ? Math.max((d.total / maior) * 78, d.total > 0 ? 4 : 1) : 1;
    return `<div class="coluna"><span class="valor-barra">${d.total > 0 ? Math.round(d.total) : ""}</span><div class="barra" style="height:${altura}%"></div></div>`;
  }).join("");
  document.querySelector("#legendaVendas").innerHTML = dias.map(function (d) { return "<span>" + d.nome + "</span>"; }).join("");
  // Tabela só para leitor de tela (o gráfico em si é uma imagem para ele).
  document.querySelector("#tabelaVendas").innerHTML = "<caption>Vendas por dia, em reais</caption>" +
    dias.map(function (d) { return "<tr><th>" + d.nome + "</th><td>" + formatarPreco(d.total) + "</td></tr>"; }).join("");
}

// "lista" vem do servidor: os 5 produtos mais vendidos [{ nome, qtd }].
function desenharRanking(lista) {
  var maior = lista.length > 0 ? lista[0].qtd : 1;
  document.querySelector("#rankingProdutos").innerHTML = lista.map(function (item) {
    return `<li><div class="linha"><span>${escaparHtml(item.nome)}</span><strong>${item.qtd} un.</strong></div>
      <div class="trilho"><div class="preenchido" style="width:${(item.qtd / maior) * 100}%"></div></div></li>`;
  }).join("") || '<li class="vazio">Ainda sem vendas.</li>';
}

// ======================================================================
// 4. MINHA LOJA
// ======================================================================
function desenharPerfil() {
  var loja = minhaLoja();
  document.querySelector("#dadosLoja").innerHTML = `
    <p><strong>${escaparHtml(loja.nome)}</strong> <span class="selo selo-neutro">${escaparHtml(loja.segmento)}</span></p>
    <p>${escaparHtml(loja.descricao)}</p>
    <p class="suave">📍 ${escaparHtml(nomeDaRegiao(loja.regiao))} · ${escaparHtml(loja.endereco)}</p>
    <p class="suave">📧 ${escaparHtml(loja.email)} · 📞 ${escaparHtml(loja.telefone)}</p>
    <p class="suave">CNPJ (fictício): ${escaparHtml(loja.cnpj)}</p>`;
}

// ======================================================================
// EVENTOS
// ======================================================================
document.querySelector("#conteudo").addEventListener("click", function (evento) {
  var alvo = evento.target;
  var el;

  el = alvo.closest("[data-confirmar]");
  if (el) { mudarStatus(Number(el.dataset.confirmar), "confirmado"); return; }

  el = alvo.closest("[data-recusar]");
  if (el) {
    if (window.confirm("Recusar este pedido? As peças voltam para o estoque.")) { mudarStatus(Number(el.dataset.recusar), "recusado"); }
    return;
  }

  el = alvo.closest("[data-avancar]");
  if (el) {
    var pedido = buscarPorId(lerDado("pedidos", []), Number(el.dataset.avancar));
    var proximo = pedido ? proximoStatus(pedido.status) : null;
    if (proximo) { mudarStatus(pedido.id, proximo); }
    return;
  }

  el = alvo.closest("[data-editar]");
  if (el) { produtoEditandoId = Number(el.dataset.editar); irPara("form"); return; }

  el = alvo.closest("[data-excluir]");
  if (el) { excluirProduto(Number(el.dataset.excluir)); return; }

  el = alvo.closest("[data-filtro]");
  if (el) { filtroPedidos = el.dataset.filtro; desenharPedidos(); return; }
});

document.querySelectorAll(".menu-item").forEach(function (botao) {
  botao.addEventListener("click", function () { irPara(botao.dataset.ir); });
});

document.querySelector("#botaoNovoProduto").addEventListener("click", function () {
  produtoEditandoId = null;
  irPara("form");
});
document.querySelector("#botaoVoltarForm").addEventListener("click", function () { irPara("catalogo"); });
document.querySelector("#formProduto").addEventListener("submit", salvarProduto);

document.querySelector("#botaoSair").addEventListener("click", function () {
  encerrarSessao("loja");
  window.location.href = "index.html";
});
document.querySelector("#botaoResetar").addEventListener("click", async function () {
  if (window.confirm("Apagar tudo e voltar aos dados de demonstração?")) {
    try {
      await resetarDados();
      encerrarSessao();
      window.location.href = "index.html";
    } catch (falha) { mostrarAviso(falha.message); }
  }
});

// Atualização automática: a cada 10 s busca os pedidos no servidor, então um pedido
// novo feito pelo cliente aparece aqui sem recarregar. (No protótipo isso era o evento "storage".)
async function sincronizar() {
  if (document.hidden) { return; }
  try {
    await carregarPedidos(true);
  } catch (falha) {
    return; // sem rede agora: tenta no próximo ciclo
  }
  atualizarContadorPedidos();
  if (telaAtual === "pedidos") { desenharPedidos(); }
}
setInterval(sincronizar, 10000);

// ======================================================================
// INÍCIO
// ======================================================================
if (sessao && sessao.tipo === "loja" && sessao.token) {
  iniciarLoja();
} else {
  window.location.href = "index.html"; // sem login de loja, volta para a entrada
}

// Carrega a loja, os pedidos e o catálogo e abre a primeira tela.
async function iniciarLoja() {
  try {
    await carregarReferencias();
    await Promise.all([carregarLoja(), carregarPedidos(), carregarProdutos()]);
  } catch (falha) {
    mostrarAviso(falha.message);
  }
  // "Resetar dados de demonstração" só existe quando o servidor está em modo demo.
  document.querySelector("#botaoResetar").hidden = !CONFIG_SERVIDOR.demo;
  if (minhaLoja()) { document.querySelector("#nomeLojaTopo").textContent = minhaLoja().nome; }
  irPara("pedidos");
}
