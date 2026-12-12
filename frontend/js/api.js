/* ==========================================================
   api.js — CONVERSA COM O SERVIDOR (fetch + token JWT)

   Todas as telas usam o objeto "api" daqui:
     var dados = await api.get("/produtos?regiao=centro");
     await api.post("/cliente/pedidos", { ... });

   O que ele cuida:
     - manda o token (JWT) da sessão no cabeçalho Authorization;
     - mostra "Carregando..." se a resposta demorar;
     - transforma erros do servidor em exceções com mensagem em português
       (erro.message) e o código HTTP (erro.status);
     - se o servidor disser que a sessão expirou (401), volta para a entrada.

   Usa async/await: "await" espera a resposta sem travar a página.
   ========================================================== */

var API_BASE = (window.YOURCLOTH_API_URL || "") + "/api";

// Configuração pública do servidor (preenchida por carregarReferencias()).
var CONFIG_SERVIDOR = { demo: false, freteEntrega: 8 };

var api = {
  perfil: "cliente",   // de qual sessão (cliente ou loja) sai o token
  pendentes: 0,
  temporizador: null
};

// ---------- Indicador "Carregando..." ----------
function elementoCarregando() {
  var el = document.querySelector("#carregando");
  if (!el) {
    el = document.createElement("div");
    el.id = "carregando";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    el.textContent = "Carregando...";
    el.hidden = true;
    (document.querySelector(".celular") || document.body).appendChild(el);
  }
  return el;
}

function contarPendentes(delta) {
  api.pendentes += delta;
  if (api.pendentes > 0 && !api.temporizador) {
    // Só aparece se demorar mais de 300 ms (evita piscar em respostas rápidas).
    api.temporizador = setTimeout(function () { elementoCarregando().hidden = false; }, 300);
  }
  if (api.pendentes <= 0) {
    api.pendentes = 0;
    clearTimeout(api.temporizador);
    api.temporizador = null;
    elementoCarregando().hidden = true;
  }
}

function criarErro(status, mensagem, detalhes) {
  var erro = new Error(mensagem);
  erro.status = status;
  erro.detalhes = detalhes || [];
  return erro;
}

// ---------- Chamada genérica ----------
// opcoes.silencioso = true -> não mostra "Carregando..." (usado na atualização automática).
api.chamar = async function (metodo, caminho, corpo, opcoes) {
  opcoes = opcoes || {};
  var sessao = lerSessao(api.perfil);
  var cabecalhos = { "Accept": "application/json" };
  if (corpo !== undefined) { cabecalhos["Content-Type"] = "application/json"; }
  if (sessao && sessao.token) { cabecalhos["Authorization"] = "Bearer " + sessao.token; }

  if (!opcoes.silencioso) { contarPendentes(1); }
  try {
    var resposta;
    try {
      resposta = await fetch(API_BASE + caminho, {
        method: metodo,
        headers: cabecalhos,
        body: corpo !== undefined ? JSON.stringify(corpo) : undefined
      });
    } catch (falhaDeRede) {
      throw criarErro(0, "Sem conexão com o servidor. Verifique a internet e tente de novo.");
    }
    if (resposta.status === 204) { return null; }

    var dados = null;
    try { dados = await resposta.json(); } catch (naoEhJson) { /* resposta sem corpo */ }

    if (!resposta.ok) {
      // 401 com token = sessão vencida: limpa e volta para a entrada.
      if (resposta.status === 401 && sessao && sessao.token && !opcoes.semRedirecionar) {
        encerrarSessao(api.perfil);
        window.location.href = "index.html";
      }
      throw criarErro(resposta.status, (dados && dados.erro) || "Algo deu errado. Tente novamente.", dados && dados.detalhes);
    }
    return dados;
  } finally {
    if (!opcoes.silencioso) { contarPendentes(-1); }
  }
};

api.get = function (caminho, opcoes) { return api.chamar("GET", caminho, undefined, opcoes); };
api.post = function (caminho, corpo, opcoes) { return api.chamar("POST", caminho, corpo === undefined ? {} : corpo, opcoes); };
api.put = function (caminho, corpo, opcoes) { return api.chamar("PUT", caminho, corpo === undefined ? {} : corpo, opcoes); };
api.patch = function (caminho, corpo, opcoes) { return api.chamar("PATCH", caminho, corpo, opcoes); };
api.del = function (caminho, opcoes) { return api.chamar("DELETE", caminho, undefined, opcoes); };

// Lista de bairros, categorias e configuração pública: vêm do banco de dados.
// (As listas em dados.js servem só de valor inicial.)
async function carregarReferencias() {
  var resultados = await Promise.all([api.get("/config"), api.get("/regioes"), api.get("/categorias")]);
  CONFIG_SERVIDOR = resultados[0];
  FRETE_ENTREGA = resultados[0].freteEntrega;
  REGIOES = resultados[1];
  CATEGORIAS = resultados[2];
}
