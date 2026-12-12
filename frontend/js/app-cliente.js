/* ==========================================================
   app-cliente.js — lógica do app do cliente (cliente.html)

   Como funciona: a página tem várias <section> ("telas") e só uma
   fica visível por vez. mostrarTela() troca a tela; as funções
   "desenhar..." montam o conteúdo de cada uma com os dados que
   estão na memória (cacheServidor, ver util.js).

   INTEGRAÇÃO COM A API: antes de desenhar uma tela, desenharTela()
   busca no servidor os dados que ela precisa (carregarDadosDaTela) e
   guarda no cache; as funções "desenhar..." continuam iguais às do
   protótipo. Toda ação que muda dados (carrinho, pedido, favorito,
   avaliação...) é uma chamada à API.

   Resumo do arquivo:
     1. Estado e navegação      4. Produto, loja e favoritos
     2. Região (GPS)            5. Carrinho e pedido
     3. Início e recomendação   6. Pedidos, avaliação, avisos, conta
   ========================================================== */

api.perfil = "cliente";
var sessao = lerSessao("cliente");

// ---------- Estado do app (variáveis que lembram "onde estamos") ----------
var regiaoAtiva = lerDado("regiao", null);
var telaAtual = "";
var idAtual = null;       // id do produto/loja/pedido aberto (telas de detalhe)
var pilha = [];           // telas anteriores, para o botão "Voltar"
var abaAtual = "recentes";
var tamanhoEscolhido = "";
var corEscolhida = "";

// ======================================================================
// 1. NAVEGAÇÃO
// ======================================================================

// Qual botão do menu inferior fica "marcado" em cada tela.
var MENU_DA_TELA = {
  home: "home", busca: "busca", carrinho: "carrinho", pedidos: "pedidos",
  pedido: "pedidos", avisos: "avisos", produto: "home", loja: "home"
};

// Esconde todas as telas e mostra só a pedida.
function mostrarTela(nome) {
  document.querySelectorAll("#conteudo > .tela").forEach(function (secao) { secao.hidden = true; });
  var atual = document.querySelector("#tela-" + nome);
  atual.hidden = false;
  telaAtual = nome;

  document.querySelectorAll(".menu-item").forEach(function (botao) {
    if (botao.dataset.ir === MENU_DA_TELA[nome]) {
      botao.setAttribute("aria-current", "page");
    } else {
      botao.removeAttribute("aria-current");
    }
  });

  document.querySelector("#conteudo").scrollTop = 0;
  // Leva o foco para o título: quem usa leitor de tela percebe que a tela mudou.
  var titulo = atual.querySelector("h2");
  if (titulo) {
    titulo.setAttribute("tabindex", "-1");
    titulo.focus({ preventScroll: true });
  }
}

// Vai para uma tela. Telas de detalhe (produto, loja, pedido) empilham a
// tela anterior para o "Voltar" funcionar; as demais zeram a pilha.
function irPara(nome, id) {
  if (!regiaoAtiva && nome !== "regiao" && nome !== "conta") { nome = "regiao"; }
  var ehDetalhe = (nome === "produto" || nome === "loja" || nome === "pedido");
  if (ehDetalhe && telaAtual && telaAtual !== "regiao") {
    pilha.push({ nome: telaAtual, id: idAtual });
  } else if (!ehDetalhe) {
    pilha = [];
  }
  return desenharTela(nome, id); // Promise: termina quando a tela já foi desenhada
}

function voltar() {
  var anterior = pilha.pop();
  if (anterior) { desenharTela(anterior.nome, anterior.id); } else { desenharTela("home"); }
}

// Busca no servidor o que a tela precisa e guarda no cache (memória).
async function carregarDadosDaTela(nome, id) {
  if (nome === "home") {
    await Promise.all([atualizarProdutos(), carregarFavoritos(), carregarPontos(), carregarAvisos()]);
  } else if (nome === "busca") {
    await atualizarProdutos();
  } else if (nome === "produto") {
    await carregarProduto(id);
  } else if (nome === "loja") {
    await Promise.all([atualizarProdutos(), carregarFavoritos()]);
  } else if (nome === "carrinho") {
    await carregarCarrinho();
    await atualizarProdutos(); // preços e estoque atuais
  } else if (nome === "pedidos" || nome === "pedido") {
    await carregarPedidos();
  } else if (nome === "avisos") {
    await carregarAvisos();
  }
}

// Conta qual foi a última navegação: se o cliente tocou em outra tela enquanto
// esta ainda carregava, a resposta atrasada é ignorada.
var navegacaoAtual = 0;

// Busca os dados, mostra a tela e monta o conteúdo dela.
async function desenharTela(nome, id) {
  var minhaNavegacao = ++navegacaoAtual;
  try {
    await carregarDadosDaTela(nome, id);
  } catch (falha) {
    mostrarAviso(falha.message); // segue com o que já está em memória
  }
  if (minhaNavegacao !== navegacaoAtual) { return; }
  idAtual = id || null;
  mostrarTela(nome);
  desenharConteudo(nome, id);
  atualizarContadores();
}

// Monta o conteúdo da tela com o que está no cache (não vai ao servidor).
function desenharConteudo(nome, id) {
  if (nome === "regiao") { desenharRegiao(); }
  else if (nome === "home") { desenharHome(); }
  else if (nome === "busca") { desenharBusca(); }
  else if (nome === "produto") { desenharProduto(id); }
  else if (nome === "loja") { desenharLoja(id); }
  else if (nome === "carrinho") { desenharCarrinho(); }
  else if (nome === "pedidos") { desenharPedidos(); }
  else if (nome === "pedido") { desenharPedido(id); }
  else if (nome === "avisos") { desenharAvisos(); }
  else if (nome === "conta") { desenharConta(); }
}

// Redesenha a tela atual com os dados em memória (usado na atualização automática).
function atualizarTelaAtual() {
  if (telaAtual && telaAtual !== "regiao") { desenharConteudo(telaAtual, idAtual); atualizarContadores(); }
}

// ---------- Carregamento de dados (API -> cache) ----------
async function carregarLojas() { guardarCache("lojas", await api.get("/lojas")); }
async function carregarFavoritos() { guardarCache("favoritos", await api.get("/cliente/favoritos")); }
async function carregarCarrinho() { guardarCache("carrinho", await api.get("/cliente/carrinho")); }
async function carregarAvisos(silencioso) {
  guardarCache("notificacoes", await api.get("/cliente/notificacoes", { silencioso: silencioso }));
}
async function carregarPedidos(silencioso) {
  guardarCache("pedidos", await api.get("/cliente/pedidos", { silencioso: silencioso }));
}
async function carregarPontos() {
  guardarCache("pontosCategorias", (await api.get("/cliente/recomendacoes")).pontosCategorias);
}

// Produtos da região ativa (+ os de outras regiões que ainda estão no carrinho).
async function atualizarProdutos() {
  if (!regiaoAtiva) { return; }
  var lista = await api.get("/produtos?regiao=" + encodeURIComponent(regiaoAtiva) + "&limite=200");
  var ids = lista.map(function (p) { return p.id; });
  var faltando = [];
  lerDado("carrinho", []).forEach(function (item) {
    if (ids.indexOf(item.produtoId) === -1 && faltando.indexOf(item.produtoId) === -1) { faltando.push(item.produtoId); }
  });
  for (var i = 0; i < faltando.length; i++) {
    try { lista.push(await api.get("/produtos/" + faltando[i], { silencioso: true })); }
    catch (naoExiste) { /* o produto foi excluído: o item some do carrinho na próxima carga */ }
  }
  guardarCache("produtos", lista);
}

// Um produto (com estoque atual) e as avaliações dele.
async function carregarProduto(id) {
  var resultados = await Promise.all([
    api.get("/produtos/" + id),
    api.get("/produtos/" + id + "/avaliacoes"),
    carregarFavoritos()
  ]);
  var produtos = lerDado("produtos", []).filter(function (p) { return p.id !== resultados[0].id; });
  produtos.push(resultados[0]);
  guardarCache("produtos", produtos);
  guardarCache("avaliacoes", resultados[1]);
}

// Bolinhas de número no menu (itens do carrinho e avisos não lidos).
function atualizarContadores() {
  var totalItens = 0;
  lerDado("carrinho", []).forEach(function (item) { totalItens += item.qtd; });
  var naoLidas = lerDado("notificacoes", []).filter(function (n) { return !n.lida; }).length;
  definirContador("#contadorCarrinho", totalItens, " itens no carrinho");
  definirContador("#contadorAvisos", naoLidas, " avisos não lidos");
}

function definirContador(seletor, quantidade, textoLeitor) {
  var bolinha = document.querySelector(seletor);
  bolinha.hidden = quantidade === 0;
  bolinha.textContent = quantidade;
  bolinha.setAttribute("aria-label", quantidade + textoLeitor);
}

// ======================================================================
// 2. REGIÃO (RF1) — GPS com plano B (seletor manual)
// ======================================================================

function desenharRegiao() {
  var select = document.querySelector("#selectRegiao");
  if (select.options.length === 0) {
    REGIOES.forEach(function (regiao) {
      var opcao = document.createElement("option");
      opcao.value = regiao.id;
      opcao.textContent = regiao.nome;
      select.appendChild(opcao);
    });
  }
  if (regiaoAtiva) { select.value = regiaoAtiva; }
}

// Pede a posição ao navegador. Pode falhar (permissão negada, ou bloqueio
// ao abrir como file://), por isso o seletor manual sempre funciona.
function usarGps() {
  var status = document.querySelector("#statusGps");
  if (!navigator.geolocation) {
    status.textContent = "Este navegador não tem GPS. Escolha o bairro abaixo.";
    return;
  }
  status.textContent = "Procurando sua localização...";
  navigator.geolocation.getCurrentPosition(
    function (posicao) {
      // Achamos o bairro cuja coordenada (aproximada) está mais perto.
      var melhor = null, menorDistancia = Infinity;
      REGIOES.forEach(function (regiao) {
        var d = distanciaKm(posicao.coords.latitude, posicao.coords.longitude, regiao.lat, regiao.lon);
        if (d < menorDistancia) { menorDistancia = d; melhor = regiao; }
      });
      // A posição não é guardada: só usamos para escolher o bairro.
      if (menorDistancia > 30) {
        status.textContent = "Você parece estar fora das regiões do protótipo. Escolha um bairro abaixo.";
        return;
      }
      document.querySelector("#selectRegiao").value = melhor.id;
      status.textContent = "Detectamos: " + melhor.nome + " (a cerca de " + Math.round(menorDistancia) + " km). Confirme abaixo.";
    },
    function () {
      status.textContent = "Não foi possível usar o GPS (permissão negada ou bloqueado neste modo). Escolha o bairro abaixo.";
    },
    { timeout: 8000 }
  );
}

function confirmarRegiao() {
  regiaoAtiva = document.querySelector("#selectRegiao").value;
  salvarDado("regiao", regiaoAtiva);
  document.querySelector("#nomeRegiao").textContent = nomeDaRegiao(regiaoAtiva);
  mostrarAviso("Região ativa: " + nomeDaRegiao(regiaoAtiva));
  irPara("home");
}

// ======================================================================
// 3. INÍCIO: lojas da região, recomendação (RF3) e abas (RF8)
// ======================================================================

function lojasDaRegiao() {
  return lerDado("lojas", []).filter(function (loja) { return loja.regiao === regiaoAtiva; });
}

// Só produtos de lojas da região ativa (é isso que o artigo pede no RF1).
function produtosDaRegiao() {
  var ids = lojasDaRegiao().map(function (loja) { return loja.id; });
  return lerDado("produtos", []).filter(function (p) { return ids.indexOf(p.lojaId) !== -1; });
}

function nomeDaLoja(lojaId) {
  var loja = buscarPorId(lerDado("lojas", []), lojaId);
  return loja ? loja.nome : "Loja";
}

// "R$ 99,90" com o preço antigo riscado quando há promoção.
function precoHtml(p) {
  if (p.precoPromo) {
    return `<span class="preco">${formatarPreco(p.precoPromo)}</span> <span class="preco-antigo"><span class="so-leitor">de </span>${formatarPreco(p.preco)}</span>`;
  }
  return `<span class="preco">${formatarPreco(p.preco)}</span>`;
}

// Cartão de produto (usado na home, busca e ficha da loja).
function htmlCartaoProduto(p) {
  var selo = "";
  if (p.estoque <= 0) {
    selo = '<span class="selo selo-vermelho">Esgotado</span>';
  } else if (p.precoPromo) {
    selo = '<span class="selo">-' + Math.round(100 - (p.precoPromo / p.preco) * 100) + '%</span>';
  }
  var media = typeof p.media === "number" ? p.media : mediaProduto(p.id);
  var nota = media > 0
    ? `<span class="estrelas" aria-hidden="true">${estrelas(media)}</span><span class="so-leitor">Nota ${media.toFixed(1)} de 5</span>`
    : '<span class="suave">Sem avaliações</span>';
  return `
    <button type="button" class="produto-cartao" data-produto="${p.id}">
      <span class="produto-foto" style="background:${escaparHtml(p.fundo)}" aria-hidden="true">${escaparHtml(emojiDoProduto(p))}${selo}</span>
      <span class="produto-info">
        <span class="produto-nome">${escaparHtml(p.nome)}</span>
        <span class="produto-loja">${escaparHtml(nomeDaLoja(p.lojaId))}</span>
        <span>${precoHtml(p)}</span>
        <span>${nota}</span>
      </span>
    </button>`;
}

function htmlGrade(lista, mensagemVazia) {
  if (lista.length === 0) { return `<p class="vazio">${mensagemVazia}</p>`; }
  return '<div class="grade-produtos">' + lista.map(htmlCartaoProduto).join("") + "</div>";
}

// ---------- Recomendação simples (RF3) ----------
// Ideia: descobrir de quais CATEGORIAS o cliente mais gosta e mostrar
// primeiro os produtos delas. Cada ação vale pontos:
//   - abrir um produto ................ 1 ponto para a categoria dele
//   - comprar um produto .............. 3 pontos (compra pesa mais que olhar)
//   - cada produto de loja favorita ... 1 ponto para a categoria dele
// Depois ordenamos os produtos pela pontuação da categoria; se empatar,
// o mais novo aparece primeiro. É simples de propósito: dá para explicar
// em sala e mostra a ideia de "histórico -> sugestão" do artigo.
function calcularPontosCategorias() {
  // A conta é feita no servidor (GET /cliente/recomendacoes) e chega pronta em
  // memória como { "Vestidos": 4, "Calças": 4, ... }.
  return lerDado("pontosCategorias", {});
}

function recomendados() {
  var pontos = calcularPontosCategorias();
  var lista = produtosDaRegiao().filter(function (p) { return p.estoque > 0; });
  lista.sort(function (a, b) {
    var pa = pontos[a.categoria] || 0;
    var pb = pontos[b.categoria] || 0;
    if (pb !== pa) { return pb - pa; }   // mais pontos primeiro
    return b.criadoEm - a.criadoEm;      // empate: mais novo primeiro
  });
  return lista.slice(0, 4);
}

function desenharHome() {
  document.querySelector("#nomeRegiao").textContent = nomeDaRegiao(regiaoAtiva);
  document.querySelector("#tituloHome").textContent = "Olá, " + sessao.nome.split(" ")[0] + "!";
  var qtdLojas = lojasDaRegiao().length;
  document.querySelector("#resumoRegiao").textContent =
    qtdLojas + (qtdLojas === 1 ? " loja parceira" : " lojas parceiras") + " em " + nomeDaRegiao(regiaoAtiva) + ".";
  document.querySelector("#listaRecomendados").innerHTML =
    recomendados().map(htmlCartaoProduto).join("") || '<p class="vazio">Ainda não há produtos nesta região.</p>';
  desenharAba();
}

// Conteúdo da aba escolhida (Recentes, Promoções, Favoritos ou Categorias).
function desenharAba() {
  var painel = document.querySelector("#painelAbas");
  document.querySelectorAll("#abasHome .aba").forEach(function (botao) {
    botao.setAttribute("aria-selected", botao.dataset.aba === abaAtual ? "true" : "false");
  });
  painel.setAttribute("aria-labelledby", "aba-" + abaAtual);

  var produtos = produtosDaRegiao();

  if (abaAtual === "recentes") {
    produtos.sort(function (a, b) { return b.criadoEm - a.criadoEm; });
    painel.innerHTML = htmlGrade(produtos.slice(0, 8), "Nenhum produto recente.");

  } else if (abaAtual === "promocoes") {
    var emPromocao = produtos.filter(function (p) { return p.precoPromo; });
    painel.innerHTML = htmlGrade(emPromocao, "Nenhuma promoção por enquanto.");

  } else if (abaAtual === "favoritos") {
    var favoritos = lerDado("favoritos", []);
    var lojasFav = lojasDaRegiao().filter(function (l) { return favoritos.indexOf(l.id) !== -1; });
    if (lojasFav.length === 0) {
      painel.innerHTML = '<p class="vazio">Você ainda não favoritou nenhuma loja desta região. Abra um produto e toque em "Favoritar loja".</p>';
      return;
    }
    var cartoes = lojasFav.map(function (loja) {
      return `<article class="cartao">
        <div class="linha"><strong>${escaparHtml(loja.nome)}</strong>
        <button type="button" class="botao-secundario botao-pequeno" data-loja="${loja.id}">Ver loja</button></div>
        <p class="suave">${escaparHtml(loja.segmento)} · ${escaparHtml(loja.horario)}</p></article>`;
    }).join("");
    var idsFav = lojasFav.map(function (l) { return l.id; });
    var deFavoritas = produtos.filter(function (p) { return idsFav.indexOf(p.lojaId) !== -1; });
    deFavoritas.sort(function (a, b) { return b.criadoEm - a.criadoEm; });
    painel.innerHTML = cartoes + "<h3>Novidades das suas lojas</h3>" + htmlGrade(deFavoritas, "Sem produtos.");

  } else { // categorias
    painel.innerHTML = '<div class="chips">' + CATEGORIAS.map(function (categoria) {
      return `<button type="button" class="chip" data-categoria="${escaparHtml(categoria)}">${rotuloCategoria(categoria)}</button>`;
    }).join("") + "</div>";
  }
}

// Emoji + nome da categoria no chip.
function rotuloCategoria(categoria) {
  return (EMOJI_CATEGORIA[categoria] || "") + " " + escaparHtml(categoria);
}

// ======================================================================
// 3b. BUSCA COM FILTROS (RF4)
// ======================================================================

// Põe os tamanhos em ordem: P, M, G, GG, Único e depois números.
function ordenarTamanhos(lista) {
  var letras = ["P", "M", "G", "GG", "Único"];
  return lista.sort(function (a, b) {
    var ia = letras.indexOf(a), ib = letras.indexOf(b);
    if (ia !== -1 && ib !== -1) { return ia - ib; }
    if (ia !== -1) { return -1; }
    if (ib !== -1) { return 1; }
    return Number(a) - Number(b);
  });
}

// Preenche um <select> mantendo a escolha atual (se ela ainda existir).
function preencherSelect(seletor, valores, rotuloTodos) {
  var select = document.querySelector(seletor);
  var escolhido = select.value;
  select.innerHTML = '<option value="">' + rotuloTodos + "</option>" +
    valores.map(function (v) { return `<option value="${escaparHtml(v)}">${escaparHtml(v)}</option>`; }).join("");
  select.value = escolhido;
}

function desenharBusca() {
  var tamanhos = [];
  produtosDaRegiao().forEach(function (p) {
    p.tamanhos.forEach(function (t) { if (tamanhos.indexOf(t) === -1) { tamanhos.push(t); } });
  });
  preencherSelect("#filtroCategoria", CATEGORIAS, "Todas");
  preencherSelect("#filtroTamanho", ordenarTamanhos(tamanhos), "Todos");
  preencherSelect("#filtroCor", CORES.map(function (c) { return c.nome; }), "Todas");
  filtrarProdutos();
}

// A busca roda no servidor (GET /produtos?...): os filtros viram parâmetros e o
// banco devolve só o que combina. Esperamos 250 ms depois da última tecla para
// não fazer uma consulta a cada letra.
var temporizadorBusca = null;
var buscaEmAndamento = 0;

function filtrarProdutos() {
  clearTimeout(temporizadorBusca);
  temporizadorBusca = setTimeout(executarBusca, 250);
}

async function executarBusca() {
  var texto = document.querySelector("#buscaTexto").value.trim();
  var categoria = document.querySelector("#filtroCategoria").value;
  var tamanho = document.querySelector("#filtroTamanho").value;
  var cor = document.querySelector("#filtroCor").value;
  var minimo = document.querySelector("#filtroPrecoMin").value;
  var maximo = document.querySelector("#filtroPrecoMax").value;
  var notaMinima = Number(document.querySelector("#filtroAvaliacao").value);

  var parametros = "regiao=" + encodeURIComponent(regiaoAtiva) + "&limite=200";
  if (texto) { parametros += "&q=" + encodeURIComponent(texto); }
  if (categoria) { parametros += "&categoria=" + encodeURIComponent(categoria); }
  if (tamanho) { parametros += "&tamanho=" + encodeURIComponent(tamanho); }
  if (cor) { parametros += "&cor=" + encodeURIComponent(cor); }
  if (minimo !== "") { parametros += "&precoMin=" + encodeURIComponent(minimo); }
  if (maximo !== "") { parametros += "&precoMax=" + encodeURIComponent(maximo); }
  if (notaMinima > 0) { parametros += "&notaMin=" + notaMinima; }

  var minha = ++buscaEmAndamento;
  try {
    var achados = await api.get("/produtos?" + parametros, { silencioso: true });
    if (minha !== buscaEmAndamento) { return; } // chegou uma busca mais nova
    document.querySelector("#contagemBusca").textContent =
      achados.length + (achados.length === 1 ? " produto encontrado" : " produtos encontrados") + " em " + nomeDaRegiao(regiaoAtiva) + ".";
    document.querySelector("#resultadosBusca").innerHTML =
      achados.map(htmlCartaoProduto).join("") || '<p class="vazio">Nada encontrado. Tente tirar algum filtro.</p>';
  } catch (falha) {
    if (minha === buscaEmAndamento) { document.querySelector("#contagemBusca").textContent = falha.message; }
  }
}

function limparBusca() {
  document.querySelector("#buscaTexto").value = "";
  document.querySelector("#filtroPrecoMin").value = "";
  document.querySelector("#filtroPrecoMax").value = "";
  document.querySelector("#filtroAvaliacao").value = "0";
  ["#filtroCategoria", "#filtroTamanho", "#filtroCor"].forEach(function (s) { document.querySelector(s).value = ""; });
  filtrarProdutos();
}

// ======================================================================
// 4. PRODUTO, LOJA E FAVORITOS
// ======================================================================

// Conta que o cliente abriu o produto (alimenta a recomendação) e que
// mais uma pessoa viu o produto (alimenta a taxa de conversão da loja).
function registrarVisualizacao(produtoId) {
  // Sem esperar resposta: se falhar, a visualização simplesmente não conta.
  api.post("/produtos/" + produtoId + "/visualizacao", {}, { silencioso: true }).catch(function () {});
}

function desenharProduto(id) {
  var p = buscarPorId(lerDado("produtos", []), id);
  if (!p) {            // a loja pode ter excluído o produto
    mostrarAviso("Esse produto não existe mais.");
    voltar();
    return;
  }
  // Se só existe uma opção de tamanho/cor, já deixamos escolhida.
  tamanhoEscolhido = p.tamanhos.length === 1 ? p.tamanhos[0] : "";
  corEscolhida = p.cores.length === 1 ? p.cores[0] : "";

  document.querySelector("#produtoNome").textContent = p.nome;
  document.querySelector("#produtoPreco").innerHTML = precoHtml(p);
  document.querySelector("#produtoDescricao").textContent = p.descricao;
  document.querySelector("#produtoLoja").innerHTML =
    `Vendido por <button type="button" class="voltar" data-loja="${p.lojaId}" style="min-height:0;text-decoration:underline">${escaparHtml(nomeDaLoja(p.lojaId))}</button> · ${escaparHtml(p.categoria)}`;
  document.querySelector("#erroProduto").textContent = "";

  // "Fotos" de mentira: o mesmo emoji sobre fundos diferentes.
  var fundos = [p.fundo, FUNDOS[p.id % FUNDOS.length], FUNDOS[(p.id + 2) % FUNDOS.length]];
  var foto = document.querySelector("#fotoProduto");
  foto.textContent = emojiDoProduto(p);
  foto.style.background = fundos[0];
  foto.setAttribute("aria-label", "Foto 1 de 3 de " + p.nome + " (ilustração)");
  document.querySelector("#miniaturasProduto").innerHTML = fundos.map(function (fundo, i) {
    return `<button type="button" data-foto="${i}" data-fundo="${escaparHtml(fundo)}" aria-pressed="${i === 0}" aria-label="Ver foto ${i + 1} de 3" style="background:${escaparHtml(fundo)}">${escaparHtml(emojiDoProduto(p))}</button>`;
  }).join("");

  desenharSeletores(p);

  var botao = document.querySelector("#botaoAdicionar");
  botao.disabled = p.estoque <= 0;
  document.querySelector("#produtoEstoque").textContent =
    p.estoque <= 0 ? "Produto esgotado." : (p.estoque <= 5 ? "Corre! Restam só " + p.estoque + " unidades." : p.estoque + " unidades disponíveis.");

  atualizarBotaoFavorito("#botaoFavoritar", p.lojaId);

  var avaliacoes = lerDado("avaliacoes", []).filter(function (a) { return a.produtoId === p.id; });
  avaliacoes.sort(function (a, b) { return b.data - a.data; });
  var media = mediaProduto(p.id);
  var cabecalho = media > 0
    ? `<p><span class="estrelas" aria-hidden="true">${estrelas(media)}</span> <strong>${media.toFixed(1)}</strong> de 5 (${avaliacoes.length} avaliações)</p>`
    : '<p class="vazio">Este produto ainda não tem avaliações.</p>';
  document.querySelector("#listaAvaliacoes").innerHTML = cabecalho + avaliacoes.map(function (a) {
    return `<div class="avaliacao">
      <span class="estrelas" aria-hidden="true">${estrelas(a.nota)}</span><span class="so-leitor">Nota ${a.nota} de 5</span>
      <strong>${escaparHtml(a.autor)}</strong> <span class="suave">${tempoAtras(a.data)}</span>
      ${a.foto ? '<span class="selo selo-neutro">📷 com foto</span>' : ""}
      <p>${escaparHtml(a.comentario)}</p></div>`;
  }).join("");
}

// Botões de tamanho e de cor (aria-pressed diz ao leitor de tela qual está escolhido).
function desenharSeletores(p) {
  document.querySelector("#seletorTamanho").innerHTML = p.tamanhos.map(function (t) {
    return `<button type="button" data-tamanho="${escaparHtml(t)}" aria-pressed="${t === tamanhoEscolhido}">${escaparHtml(t)}</button>`;
  }).join("");
  document.querySelector("#seletorCor").innerHTML = p.cores.map(function (nome) {
    var cor = CORES.filter(function (c) { return c.nome === nome; })[0];
    var hex = cor ? cor.hex : "#999";
    return `<button type="button" data-cor="${escaparHtml(nome)}" aria-pressed="${nome === corEscolhida}"><span class="amostra" style="background:${hex}" aria-hidden="true"></span>${escaparHtml(nome)}</button>`;
  }).join("");
}

async function adicionarAoCarrinho() {
  var erro = document.querySelector("#erroProduto");
  if (!tamanhoEscolhido || !corEscolhida) {
    erro.textContent = "Escolha o tamanho e a cor antes de adicionar.";
    return;
  }
  erro.textContent = "";
  try {
    // O servidor confere tamanho, cor e estoque e devolve o carrinho atualizado.
    guardarCache("carrinho", await api.post("/cliente/carrinho/itens",
      { produtoId: idAtual, tamanho: tamanhoEscolhido, cor: corEscolhida }));
    atualizarContadores();
    mostrarAviso("Adicionado ao carrinho!");
  } catch (falha) {
    erro.textContent = falha.message;
  }
}

// ---------- Favoritar loja ----------
function lojaEhFavorita(lojaId) {
  return lerDado("favoritos", []).indexOf(lojaId) !== -1;
}

function atualizarBotaoFavorito(seletor, lojaId) {
  var botao = document.querySelector(seletor);
  var favorita = lojaEhFavorita(lojaId);
  botao.setAttribute("aria-pressed", favorita);
  botao.textContent = favorita ? "♥ Loja favorita" : "♡ Favoritar loja";
}

async function alternarFavorito(lojaId) {
  var eraFavorita = lojaEhFavorita(lojaId);
  try {
    var ids = eraFavorita
      ? await api.del("/cliente/favoritos/" + lojaId)
      : await api.put("/cliente/favoritos/" + lojaId);
    guardarCache("favoritos", ids);
    mostrarAviso(eraFavorita ? "Loja removida dos favoritos." : "Você vai receber avisos de " + nomeDaLoja(lojaId) + ".");
  } catch (falha) {
    mostrarAviso(falha.message);
  }
}

function desenharLoja(id) {
  var loja = buscarPorId(lerDado("lojas", []), id);
  if (!loja) { voltar(); return; }
  document.querySelector("#lojaNome").textContent = loja.nome;
  document.querySelector("#lojaDados").innerHTML = `
    <p><span class="selo selo-neutro">${escaparHtml(loja.segmento)}</span></p>
    <p>${escaparHtml(loja.descricao)}</p>
    <p>📍 ${escaparHtml(loja.endereco)} — ${escaparHtml(nomeDaRegiao(loja.regiao))}</p>
    <p>🕘 ${escaparHtml(loja.horario)}</p>
    <p>📞 ${escaparHtml(loja.telefone)}</p>`;
  atualizarBotaoFavorito("#botaoFavoritarLoja", loja.id);
  var produtos = lerDado("produtos", []).filter(function (p) { return p.lojaId === loja.id; });
  document.querySelector("#lojaProdutos").innerHTML =
    produtos.map(htmlCartaoProduto).join("") || '<p class="vazio">Esta loja ainda não tem produtos.</p>';
}

// ======================================================================
// 5. CARRINHO E PEDIDO (RF6 + pagamento simulado, Figura 1)
// ======================================================================

// Junta cada item do carrinho com os dados atuais do produto.
// Itens de produtos que a loja apagou são descartados.
function itensDoCarrinho() {
  var produtos = lerDado("produtos", []);
  var itens = [];
  lerDado("carrinho", []).forEach(function (item, indice) {
    var p = buscarPorId(produtos, item.produtoId);
    if (p) { itens.push({ indice: indice, item: item, produto: p }); }
  });
  return itens;
}

function desenharCarrinho() {
  var itens = itensDoCarrinho();
  var caixa = document.querySelector("#itensCarrinho");
  document.querySelector("#blocoFinalizar").hidden = itens.length === 0;
  document.querySelector("#erroPagamento").innerHTML = "";

  if (itens.length === 0) {
    caixa.innerHTML = '<p class="vazio">Seu carrinho está vazio. Que tal dar uma olhada nas promoções?</p>';
    return;
  }
  caixa.innerHTML = itens.map(function (linha) {
    var p = linha.produto;
    return `<article class="cartao item-carrinho">
      <span class="mini-foto" style="background:${escaparHtml(p.fundo)}" aria-hidden="true">${escaparHtml(emojiDoProduto(p))}</span>
      <div class="dados">
        <strong>${escaparHtml(p.nome)}</strong>
        <div class="suave">${escaparHtml(nomeDaLoja(p.lojaId))} · Tam. ${escaparHtml(linha.item.tamanho)} · ${escaparHtml(linha.item.cor)}</div>
        <div class="linha">
          <span class="preco">${formatarPreco(precoAtual(p) * linha.item.qtd)}</span>
          <span class="quantidade">
            <button type="button" data-acao="menos" data-indice="${linha.indice}" aria-label="Diminuir quantidade de ${escaparHtml(p.nome)}">−</button>
            <span aria-live="polite">${linha.item.qtd}</span>
            <button type="button" data-acao="mais" data-indice="${linha.indice}" aria-label="Aumentar quantidade de ${escaparHtml(p.nome)}">+</button>
          </span>
        </div>
        <button type="button" class="voltar" data-acao="remover" data-indice="${linha.indice}" style="min-height:0;color:var(--vermelho)">Remover</button>
      </div></article>`;
  }).join("");
  atualizarResumo();
}

function formaDeEntrega() {
  return document.querySelector('input[name="entrega"]:checked').value;
}

// Subtotal, frete (uma taxa por loja, já que cada loja entrega o seu pedido) e total.
function atualizarResumo() {
  var itens = itensDoCarrinho();
  var subtotal = 0;
  var lojas = [];
  itens.forEach(function (linha) {
    subtotal += precoAtual(linha.produto) * linha.item.qtd;
    if (lojas.indexOf(linha.produto.lojaId) === -1) { lojas.push(linha.produto.lojaId); }
  });
  var entrega = formaDeEntrega() === "entrega";
  var frete = entrega ? FRETE_ENTREGA * lojas.length : 0;
  document.querySelector("#campoEndereco").hidden = !entrega;
  document.querySelector("#resumoSubtotal").textContent = formatarPreco(subtotal);
  document.querySelector("#resumoFrete").textContent = entrega ? formatarPreco(frete) : "Grátis (retirada)";
  document.querySelector("#resumoTotal").textContent = formatarPreco(subtotal + frete);
}

// Mais, menos ou remover um item (o servidor confere o estoque).
async function mudarItemCarrinho(acao, indice) {
  var item = lerDado("carrinho", [])[indice];
  if (!item) { return; }
  var quantidade = item.qtd;
  if (acao === "mais") { quantidade += 1; } else if (acao === "menos") { quantidade -= 1; } else { quantidade = 0; }
  try {
    guardarCache("carrinho", await api.patch("/cliente/carrinho/itens/" + item.id, { quantidade: quantidade }));
  } catch (falha) {
    mostrarAviso(falha.message);
  }
  desenharCarrinho();
  atualizarContadores();
}

// Mostra o erro de pagamento recusado com as duas saídas da Figura 1.
function mostrarPagamentoRecusado() {
  var caixa = document.querySelector("#erroPagamento");
  caixa.innerHTML = `Pagamento não aprovado (simulado). <span class="acoes" style="margin-top:8px;display:flex">
    <button type="button" class="botao-secundario botao-pequeno" data-acao="tentar">Tentar novamente</button>
    <button type="button" class="botao-perigo botao-pequeno" data-acao="cancelar">Cancelar pedido</button></span>`;
}

// Confirma o pedido: o servidor cria UM pedido por loja, baixa o estoque e avisa o cliente.
// Preços e estoque são conferidos lá (o navegador não decide o valor cobrado).
async function confirmarPedido(evento) {
  evento.preventDefault();
  var erro = document.querySelector("#erroPagamento");
  erro.innerHTML = "";
  if (itensDoCarrinho().length === 0) { return; }

  var entrega = formaDeEntrega();
  var endereco = document.querySelector("#enderecoEntrega").value.trim();
  if (entrega === "entrega" && endereco.length < 5) {
    erro.textContent = "Informe o endereço de entrega (pode ser fictício).";
    document.querySelector("#enderecoEntrega").focus();
    return;
  }

  try {
    // "Pagamento aprovado?" do fluxograma (Figura 1): simulado no servidor.
    var criados = await api.post("/cliente/pedidos", {
      entrega: entrega,
      endereco: endereco,
      pagamento: document.querySelector('input[name="pagamento"]:checked').value,
      simularRecusa: document.querySelector("#simularRecusa").checked
    });
    guardarCache("carrinho", []);
    document.querySelector("#simularRecusa").checked = false;
    try { await carregarAvisos(); } catch (semAvisos) { /* o contador atualiza depois */ }
    mostrarAviso(criados.length === 1 ? "Pedido #" + criados[0].id + " enviado!" : criados.length + " pedidos enviados!");
    if (criados.length === 1) { irPara("pedido", criados[0].id); } else { irPara("pedidos"); }
  } catch (falha) {
    if (falha.status === 402) { mostrarPagamentoRecusado(); }
    else { erro.textContent = falha.message; }
  }
}

// ======================================================================
// 6. PEDIDOS (RF5), AVALIAÇÃO (RF7), AVISOS (RF9) E CONTA
// ======================================================================

var NOMES_PAGAMENTO = { cartao: "Cartão (simulado)", pix: "PIX (simulado)", boleto: "Boleto (simulado)" };

// Só os pedidos feitos por este cliente.
function meusPedidos() {
  // O servidor já devolve só os pedidos do cliente logado.
  return lerDado("pedidos", []).slice();
}

// Classe do selo de cada status (só visual).
function classeDoStatus(status) {
  if (status === "entregue") { return "selo-verde"; }
  if (status === "recusado") { return "selo-vermelho"; }
  return "selo-neutro";
}

function desenharPedidos() {
  var pedidos = meusPedidos();
  pedidos.sort(function (a, b) { return b.criadoEm - a.criadoEm; });
  document.querySelector("#listaPedidos").innerHTML = pedidos.map(function (p) {
    return `<article class="cartao">
      <div class="linha"><strong>Pedido #${p.id}</strong>
        <span class="selo ${classeDoStatus(p.status)}">${nomeDoStatus(p.status, p.entrega)}</span></div>
      <p>${escaparHtml(nomeDaLoja(p.lojaId))} · ${p.itens.length} ${p.itens.length === 1 ? "item" : "itens"} · ${formatarPreco(p.total)}</p>
      <p class="suave">${formatarData(p.criadoEm)}</p>
      <button type="button" class="botao botao-pequeno" data-pedido="${p.id}">Acompanhar</button>
    </article>`;
  }).join("") || '<p class="vazio">Você ainda não fez pedidos.</p>';
}

// Detalhe do pedido: resumo, linha do tempo e formulário de avaliação.
function desenharPedido(id) {
  var pedido = buscarPorId(lerDado("pedidos", []), id);
  if (!pedido) { voltar(); return; }
  document.querySelector("#pedidoTitulo").textContent = "Pedido #" + pedido.id;

  var itens = pedido.itens.map(function (i) {
    return `<li>${i.qtd}× ${escaparHtml(i.nome)} <span class="suave">(${escaparHtml(i.tamanho)}, ${escaparHtml(i.cor)})</span> — ${formatarPreco(i.preco * i.qtd)}</li>`;
  }).join("");
  document.querySelector("#pedidoResumo").innerHTML = `
    <p><strong>${escaparHtml(nomeDaLoja(pedido.lojaId))}</strong>
       <span class="selo ${classeDoStatus(pedido.status)}">${nomeDoStatus(pedido.status, pedido.entrega)}</span></p>
    <ul style="margin:0;padding-left:18px">${itens}</ul>
    <p>${pedido.entrega === "entrega" ? "🛵 Entrega em: " + escaparHtml(pedido.endereco) : "🏬 Retirada na loja"}</p>
    <p>Pagamento: ${NOMES_PAGAMENTO[pedido.pagamento] || escaparHtml(pedido.pagamento)}</p>
    <p class="total">Total: ${formatarPreco(pedido.total)}</p>`;

  desenharLinhaDoTempo(pedido);
  desenharAvaliar(pedido);
}

// Linha do tempo: confirmado -> preparando -> saiu para entrega -> entregue.
function desenharLinhaDoTempo(pedido) {
  var etapas = pedido.status === "recusado" ? ["aguardando", "recusado"] : STATUS_ORDEM;
  var posicaoAtual = etapas.indexOf(pedido.status);
  var terminou = pedido.status === "entregue";

  document.querySelector("#linhaTempo").innerHTML = etapas.map(function (etapa, posicao) {
    var registro = pedido.historico.filter(function (h) { return h.status === etapa; })[0];
    var classe = "";
    if (posicao < posicaoAtual || (terminou && posicao === posicaoAtual)) { classe = "feito"; }
    else if (posicao === posicaoAtual) { classe = "atual"; }
    var nome = etapa === "aguardando" ? "Pedido enviado à loja" : nomeDoStatus(etapa, pedido.entrega);
    var hora = registro ? `<span class="hora">${formatarData(registro.data)}</span>` : "";
    var estado = classe === "feito" ? " (concluído)" : (classe === "atual" ? " (etapa atual)" : "");
    return `<li class="${classe}">${nome}<span class="so-leitor">${estado}</span>${hora}</li>`;
  }).join("");
}

// Formulário de avaliação: aparece só depois de "entregue" (Figura 1: "Cliente avalia").
function desenharAvaliar(pedido) {
  var area = document.querySelector("#areaAvaliar");
  if (pedido.status !== "entregue") {
    area.innerHTML = pedido.status === "recusado" ? "" :
      '<p class="suave">Você poderá avaliar os produtos depois que o pedido for entregue.</p>';
    return;
  }
  var pendentes = pedido.itens.filter(function (i) { return pedido.avaliados.indexOf(i.produtoId) === -1; });
  if (pendentes.length === 0) {
    area.innerHTML = '<p class="selo selo-verde">Obrigado! Você já avaliou este pedido.</p>';
    return;
  }
  area.innerHTML = "<h3>Avalie sua compra</h3>" + pendentes.map(function (i) {
    var estrelasBotoes = [1, 2, 3, 4, 5].map(function (n) {
      return `<button type="button" data-estrela="${n}" aria-pressed="false" aria-label="${n} ${n === 1 ? "estrela" : "estrelas"}">★</button>`;
    }).join("");
    return `<form class="cartao" data-avaliar="${i.produtoId}" novalidate>
      <strong>${escaparHtml(i.nome)}</strong>
      <div class="estrelas-escolha" role="group" aria-label="Nota de 1 a 5" data-nota="0">${estrelasBotoes}</div>
      <div class="campo"><label for="comentario-${i.produtoId}">Comentário (opcional)</label>
        <textarea id="comentario-${i.produtoId}" maxlength="300"></textarea></div>
      <label><input type="checkbox" name="foto"> Anexar uma foto de exemplo (simulado)</label>
      <p class="erro" role="alert"></p>
      <button type="submit" class="botao">Enviar avaliação</button>
    </form>`;
  }).join("");
}

// Marca as estrelas até a escolhida.
function marcarEstrelas(botao) {
  var grupo = botao.parentElement;
  var nota = Number(botao.dataset.estrela);
  grupo.dataset.nota = nota;
  grupo.querySelectorAll("button").forEach(function (b) {
    var ligada = Number(b.dataset.estrela) <= nota;
    b.classList.toggle("marcada", ligada);
    b.setAttribute("aria-pressed", Number(b.dataset.estrela) === nota);
  });
}

async function enviarAvaliacao(formulario) {
  var produtoId = Number(formulario.dataset.avaliar);
  var nota = Number(formulario.querySelector(".estrelas-escolha").dataset.nota);
  if (nota === 0) {
    formulario.querySelector(".erro").textContent = "Toque nas estrelas para dar uma nota.";
    return;
  }
  try {
    var atualizado = await api.post("/cliente/pedidos/" + idAtual + "/avaliacoes", {
      produtoId: produtoId,
      nota: nota,
      comentario: formulario.querySelector("textarea").value.trim(),
      comFoto: formulario.querySelector('input[name="foto"]').checked
    });
    // Troca o pedido no cache pelo que veio do servidor (agora com "avaliados" novo).
    guardarCache("pedidos", lerDado("pedidos", []).map(function (p) { return p.id === atualizado.id ? atualizado : p; }));
    mostrarAviso("Obrigado pela avaliação!");
    desenharPedido(idAtual);
  } catch (falha) {
    formulario.querySelector(".erro").textContent = falha.message;
  }
}

// ---------- Central de notificações (RF9, simulada) ----------
function desenharAvisos() {
  var lista = lerDado("notificacoes", []);
  lista.sort(function (a, b) { return b.data - a.data; });
  document.querySelector("#listaAvisos").innerHTML = lista.map(function (n) {
    return `<article class="cartao notificacao ${n.lida ? "" : "nao-lida"}">
      <span class="icone" aria-hidden="true">${n.tipo === "loja" ? "🏬" : "📦"}</span>
      <div><p>${n.lida ? "" : '<span class="so-leitor">Não lida. </span>'}${escaparHtml(n.texto)}</p>
      <p class="suave">${tempoAtras(n.data)}</p></div></article>`;
  }).join("") || '<p class="vazio">Sem avisos por enquanto.</p>';
}

async function marcarTodasLidas() {
  try {
    await api.post("/cliente/notificacoes/lidas");
    await carregarAvisos();
  } catch (falha) {
    mostrarAviso(falha.message);
  }
  desenharAvisos();
  atualizarContadores();
}

// ---------- Conta ----------
function desenharConta() {
  document.querySelector("#dadosConta").innerHTML = `
    <p><strong>${escaparHtml(sessao.nome)}</strong></p>
    <p class="suave">${escaparHtml(sessao.email)}</p>
    <p>📍 Região: ${regiaoAtiva ? escaparHtml(nomeDaRegiao(regiaoAtiva)) : "ainda não escolhida"}</p>`;
}

function sair() {
  encerrarSessao("cliente");
  window.location.href = "index.html";
}

// ======================================================================
// EVENTOS
// addEventListener = "quando isto acontecer, rode esta função".
// Usamos UM ouvinte de clique na área principal e descobrimos o que foi
// clicado com closest(): assim funciona também para botões criados depois
// (os que o JavaScript desenha dentro das telas).
// ======================================================================

document.querySelector("#conteudo").addEventListener("click", async function (evento) {
  var alvo = evento.target;
  var el;

  if (alvo.closest("[data-voltar]")) { voltar(); return; }

  el = alvo.closest("[data-produto]");
  if (el) { registrarVisualizacao(Number(el.dataset.produto)); irPara("produto", Number(el.dataset.produto)); return; }

  el = alvo.closest("[data-loja]");
  if (el) { irPara("loja", Number(el.dataset.loja)); return; }

  el = alvo.closest("[data-pedido]");
  if (el) { irPara("pedido", Number(el.dataset.pedido)); return; }

  el = alvo.closest("[data-categoria]");
  if (el) {
    await irPara("busca"); // espera a tela montar os filtros antes de escolher a categoria
    document.querySelector("#filtroCategoria").value = el.dataset.categoria;
    filtrarProdutos();
    return;
  }

  el = alvo.closest("[data-aba]");
  if (el) { abaAtual = el.dataset.aba; desenharAba(); return; }

  el = alvo.closest("[data-tamanho]");
  if (el) { tamanhoEscolhido = el.dataset.tamanho; desenharSeletores(buscarPorId(lerDado("produtos", []), idAtual)); return; }

  el = alvo.closest("[data-cor]");
  if (el) { corEscolhida = el.dataset.cor; desenharSeletores(buscarPorId(lerDado("produtos", []), idAtual)); return; }

  el = alvo.closest("[data-foto]");
  if (el) {
    document.querySelector("#fotoProduto").style.background = el.dataset.fundo;
    document.querySelector("#fotoProduto").setAttribute("aria-label", "Foto " + (Number(el.dataset.foto) + 1) + " de 3 (ilustração)");
    document.querySelectorAll("#miniaturasProduto button").forEach(function (b) { b.setAttribute("aria-pressed", b === el); });
    return;
  }

  el = alvo.closest("[data-acao]");
  if (el) {
    var acao = el.dataset.acao;
    if (acao === "tentar") {
      document.querySelector("#simularRecusa").checked = false;
      document.querySelector("#erroPagamento").textContent = "";
      mostrarAviso("Recusa simulada desligada. Toque em Confirmar pedido.");
    } else if (acao === "cancelar") {
      try {
        await api.del("/cliente/carrinho");
        guardarCache("carrinho", []);
        mostrarAviso("Pedido cancelado.");
        irPara("home");
      } catch (falha) { mostrarAviso(falha.message); }
    } else {
      mudarItemCarrinho(acao, Number(el.dataset.indice));
    }
    return;
  }

  el = alvo.closest("[data-estrela]");
  if (el) { marcarEstrelas(el); return; }
});

// Envio do formulário de avaliação (submit não "borbulha" para o clique, então ouvimos à parte).
document.querySelector("#conteudo").addEventListener("submit", function (evento) {
  var formulario = evento.target.closest("form[data-avaliar]");
  if (formulario) { evento.preventDefault(); enviarAvaliacao(formulario); }
});

// Menu inferior.
document.querySelectorAll(".menu-item").forEach(function (botao) {
  botao.addEventListener("click", function () { irPara(botao.dataset.ir); });
});

// Setas esquerda/direita trocam de aba (padrão de acessibilidade para abas).
document.querySelector("#abasHome").addEventListener("keydown", function (evento) {
  if (evento.key !== "ArrowRight" && evento.key !== "ArrowLeft") { return; }
  var abas = Array.prototype.slice.call(document.querySelectorAll("#abasHome .aba"));
  var posicao = abas.indexOf(document.activeElement);
  if (posicao === -1) { return; }
  var nova = (posicao + (evento.key === "ArrowRight" ? 1 : abas.length - 1)) % abas.length;
  abas[nova].focus();
  abaAtual = abas[nova].dataset.aba;
  desenharAba();
});

// Topo.
document.querySelector("#botaoRegiao").addEventListener("click", function () { irPara("regiao"); });
document.querySelector("#botaoConta").addEventListener("click", function () { irPara("conta"); });

// Região.
document.querySelector("#botaoGps").addEventListener("click", usarGps);
document.querySelector("#botaoConfirmarRegiao").addEventListener("click", confirmarRegiao);

// Busca: refaz a lista a cada mudança nos filtros.
["#buscaTexto", "#filtroCategoria", "#filtroTamanho", "#filtroCor", "#filtroAvaliacao", "#filtroPrecoMin", "#filtroPrecoMax"].forEach(function (seletor) {
  document.querySelector(seletor).addEventListener("input", filtrarProdutos);
});
document.querySelector("#botaoLimparBusca").addEventListener("click", limparBusca);

// Produto e loja.
document.querySelector("#botaoAdicionar").addEventListener("click", adicionarAoCarrinho);
document.querySelector("#botaoFavoritar").addEventListener("click", async function () {
  var p = buscarPorId(lerDado("produtos", []), idAtual);
  if (p) { await alternarFavorito(p.lojaId); atualizarBotaoFavorito("#botaoFavoritar", p.lojaId); }
});
document.querySelector("#botaoFavoritarLoja").addEventListener("click", async function () {
  await alternarFavorito(idAtual);
  atualizarBotaoFavorito("#botaoFavoritarLoja", idAtual);
});

// Carrinho.
document.querySelectorAll('input[name="entrega"]').forEach(function (radio) {
  radio.addEventListener("change", atualizarResumo);
});
document.querySelector("#formPedido").addEventListener("submit", confirmarPedido);

// Avisos e conta.
document.querySelector("#botaoLerTodas").addEventListener("click", marcarTodasLidas);
document.querySelector("#contaTrocarRegiao").addEventListener("click", function () { irPara("regiao"); });
document.querySelector("#contaSair").addEventListener("click", sair);
document.querySelector("#contaResetar").addEventListener("click", async function () {
  if (window.confirm("Apagar tudo e voltar aos dados de demonstração?")) {
    try {
      await resetarDados();
      encerrarSessao();
      window.location.href = "index.html";
    } catch (falha) { mostrarAviso(falha.message); }
  }
});

// Atualização automática: a cada 10 s busca pedidos e avisos no servidor. Assim,
// quando a loja avança o status de um pedido (em outro aparelho ou aba), o cliente
// vê a mudança sem recarregar. (No protótipo isso era o evento "storage".)
// Não redesenhamos se o cliente estiver escrevendo uma avaliação.
async function sincronizar() {
  if (document.hidden) { return; }
  try {
    await Promise.all([carregarPedidos(true), carregarAvisos(true)]);
  } catch (falha) {
    return; // sem rede agora: tenta de novo no próximo ciclo
  }
  atualizarContadores();
  var escrevendo = document.querySelector("#areaAvaliar").contains(document.activeElement);
  if ((telaAtual === "pedidos" || telaAtual === "avisos" || telaAtual === "pedido") && !escrevendo) {
    atualizarTelaAtual();
  }
}
setInterval(sincronizar, 10000);

// ======================================================================
// INÍCIO
// ======================================================================
if (sessao && sessao.tipo === "cliente" && sessao.token) {
  iniciarCliente();
} else {
  window.location.href = "index.html"; // sem login, volta para a entrada
}

// Carrega o básico (bairros, lojas, favoritos, carrinho, avisos) e abre a primeira tela.
async function iniciarCliente() {
  try {
    await carregarReferencias();
    await Promise.all([carregarLojas(), carregarFavoritos(), carregarCarrinho(), carregarAvisos()]);
  } catch (falha) {
    mostrarAviso(falha.message);
  }
  // "Resetar dados de demonstração" só existe quando o servidor está em modo demo.
  document.querySelector("#contaResetar").hidden = !CONFIG_SERVIDOR.demo;
  if (regiaoAtiva) {
    document.querySelector("#nomeRegiao").textContent = nomeDaRegiao(regiaoAtiva);
    irPara("home");
  } else {
    irPara("regiao");
  }
}
