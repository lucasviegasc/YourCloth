/* ==========================================================
   app-login.js — lógica da página de entrada (index.html)

   O que faz: alternar cliente/loja, validar os formulários,
   criar a conta / entrar pela API e guardar a sessão (token JWT)
   para levar a pessoa à página certa.
   ========================================================== */

api.perfil = "cliente"; // a entrada só usa token depois do login; ver entrar...()

// ---------- Atalhos para elementos (querySelector acha pelo seletor CSS) ----------
var formCadastro = document.querySelector("#formCadastro");
var formEntrar = document.querySelector("#formEntrar");
var camposCliente = document.querySelector("#camposCliente");
var camposLoja = document.querySelector("#camposLoja");

// ---------- Tipo de conta (cliente ou loja) ----------
function tipoSelecionado() {
  return document.querySelector('input[name="tipo"]:checked').value;
}

// Mostra os campos do cliente OU da loja (o atributo "hidden" esconde o bloco).
function atualizarTipo() {
  var ehLoja = tipoSelecionado() === "loja";
  camposCliente.hidden = ehLoja;
  camposLoja.hidden = !ehLoja;
  document.querySelector("#tituloCadastro").textContent = ehLoja ? "Dados da loja" : "Dados do cliente";
  limparErros();
  mostrarSessaoAtiva(); // o aviso "você já entrou" depende do tipo escolhido
}

// Preenche o <select> de bairros com a lista do dados.js.
function preencherRegioes() {
  var select = document.querySelector("#lRegiao");
  REGIOES.forEach(function (regiao) {
    var opcao = document.createElement("option");
    opcao.value = regiao.id;
    opcao.textContent = regiao.nome;
    select.appendChild(opcao);
  });
}

// ---------- Mensagens de erro ----------
// Cada campo tem um <span id="...Erro"> logo abaixo. role="alert" faz o
// leitor de tela avisar a mensagem quando ela aparece.
function mostrarErro(idCampo, mensagem) {
  document.querySelector("#" + idCampo + "Erro").textContent = mensagem;
  document.querySelector("#" + idCampo).setAttribute("aria-invalid", "true");
}

function limparErros() {
  document.querySelectorAll(".erro").forEach(function (span) { span.textContent = ""; });
  document.querySelectorAll("[aria-invalid]").forEach(function (campo) { campo.removeAttribute("aria-invalid"); });
}

// ---------- Validações simples ----------
function emailValido(texto) {
  // Formato básico: algo@algo.algo (não prova que o e-mail existe).
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(texto);
}

function soDigitos(texto) {
  return texto.replace(/\D/g, ""); // \D = tudo que NÃO é número
}

function dataValida(texto) {
  var partes = texto.split("/");
  if (partes.length !== 3) { return false; }
  var dia = Number(partes[0]), mes = Number(partes[1]), ano = Number(partes[2]);
  var data = new Date(ano, mes - 1, dia);
  // Se o dia não existe (ex.: 31/02), o JavaScript "corrige" a data; então comparamos.
  var existe = data.getFullYear() === ano && data.getMonth() === mes - 1 && data.getDate() === dia;
  return existe && ano > 1900 && data < new Date();
}

// Cada função devolve o id do PRIMEIRO campo com erro (para colocar o foco nele).
function validarCliente() {
  var primeiro = null;
  function falhou(id, msg) { mostrarErro(id, msg); if (!primeiro) { primeiro = id; } }

  if (document.querySelector("#cNome").value.trim().length < 3) { falhou("cNome", "Digite o nome completo."); }
  if (!emailValido(document.querySelector("#cEmail").value.trim())) { falhou("cEmail", "Digite um e-mail válido."); }
  var telefone = soDigitos(document.querySelector("#cTelefone").value);
  if (telefone.length < 10 || telefone.length > 11) { falhou("cTelefone", "Use DDD + número."); }
  if (soDigitos(document.querySelector("#cCpf").value).length !== 11) { falhou("cCpf", "O CPF tem 11 números."); }
  if (!dataValida(document.querySelector("#cNascimento").value.trim())) { falhou("cNascimento", "Use o formato DD/MM/AAAA."); }
  var senha = document.querySelector("#cSenha").value;
  if (senha.length < 8) { falhou("cSenha", "Mínimo de 8 caracteres."); }
  if (document.querySelector("#cSenha2").value !== senha) { falhou("cSenha2", "As senhas não são iguais."); }
  return primeiro;
}

function validarLoja() {
  var primeiro = null;
  function falhou(id, msg) { mostrarErro(id, msg); if (!primeiro) { primeiro = id; } }

  if (document.querySelector("#lNome").value.trim().length < 2) { falhou("lNome", "Digite o nome da loja."); }
  if (soDigitos(document.querySelector("#lCnpj").value).length !== 14) { falhou("lCnpj", "O CNPJ tem 14 números."); }
  var telefone = soDigitos(document.querySelector("#lTelefone").value);
  if (telefone.length < 10 || telefone.length > 11) { falhou("lTelefone", "Use DDD + número."); }
  if (!emailValido(document.querySelector("#lEmail").value.trim())) { falhou("lEmail", "Digite um e-mail válido."); }
  if (document.querySelector("#lDescricao").value.trim().length < 10) { falhou("lDescricao", "Conte um pouco mais (mín. 10 letras)."); }
  var senha = document.querySelector("#lSenha").value;
  if (senha.length < 8) { falhou("lSenha", "Mínimo de 8 caracteres."); }
  if (document.querySelector("#lSenha2").value !== senha) { falhou("lSenha2", "As senhas não são iguais."); }
  return primeiro;
}

// ---------- Entrar no app ----------
// O servidor devolve { token, usuario }. A sessão guarda só o necessário.
// CPF e data de nascimento são conferidos acima e NÃO são enviados nem
// guardados (minimização de dados — LGPD); a senha só viaja para o servidor,
// que guarda apenas o hash.
function iniciarSessao(resposta) {
  var u = resposta.usuario;
  salvarSessao({ tipo: u.tipo, nome: u.nome, email: u.email, token: resposta.token,
                 lojaId: u.lojaId, lojaNome: u.lojaNome });
  if (u.tipo === "cliente") {
    apagarDado("regiao"); // todo login passa pela tela de região (Figura 2)
    window.location.href = "cliente.html";
  } else {
    window.location.href = "loja.html";
  }
}

// Mostra no campo certo um erro de validação devolvido pelo servidor.
function mostrarErroDoServidor(prefixo, erro) {
  var campos = { nome: "Nome", email: "Email", senha: "Senha", telefone: "Telefone", cnpj: "Cnpj", descricao: "Descricao" };
  var detalhe = erro.detalhes && erro.detalhes[0];
  if (detalhe && campos[detalhe.campo]) {
    mostrarErro(prefixo + campos[detalhe.campo], detalhe.mensagem);
    document.querySelector("#" + prefixo + campos[detalhe.campo]).focus();
  } else if (erro.status === 409 && /e-mail/i.test(erro.message)) {
    mostrarErro(prefixo + "Email", erro.message);
  } else {
    mostrarAviso(erro.message);
  }
}

async function criarContaCliente() {
  var resposta = await api.post("/auth/cadastro/cliente", {
    nome: document.querySelector("#cNome").value.trim(),
    email: document.querySelector("#cEmail").value.trim().toLowerCase(),
    telefone: soDigitos(document.querySelector("#cTelefone").value),
    senha: document.querySelector("#cSenha").value
  });
  iniciarSessao(resposta);
}

async function criarLoja() {
  var resposta = await api.post("/auth/cadastro/loja", {
    nome: document.querySelector("#lNome").value.trim(),
    cnpj: soDigitos(document.querySelector("#lCnpj").value),
    telefone: soDigitos(document.querySelector("#lTelefone").value),
    segmento: document.querySelector("#lSegmento").value,
    regiao: document.querySelector("#lRegiao").value,
    email: document.querySelector("#lEmail").value.trim().toLowerCase(),
    descricao: document.querySelector("#lDescricao").value.trim(),
    senha: document.querySelector("#lSenha").value
  });
  iniciarSessao(resposta);
}

// ---------- Eventos (addEventListener = "quando X acontecer, rode esta função") ----------
document.querySelectorAll('input[name="tipo"]').forEach(function (radio) {
  radio.addEventListener("change", atualizarTipo);
});

formCadastro.addEventListener("submit", async function (evento) {
  evento.preventDefault(); // impede o navegador de recarregar a página
  limparErros();
  var ehLoja = tipoSelecionado() === "loja";
  var erro = ehLoja ? validarLoja() : validarCliente();
  if (erro) {
    document.querySelector("#" + erro).focus();
    return;
  }
  try {
    if (ehLoja) { await criarLoja(); } else { await criarContaCliente(); }
  } catch (falha) {
    mostrarErroDoServidor(ehLoja ? "l" : "c", falha);
  }
});

formEntrar.addEventListener("submit", async function (evento) {
  evento.preventDefault();
  limparErros();
  var email = document.querySelector("#eEmail").value.trim().toLowerCase();
  var senha = document.querySelector("#eSenha").value;
  var primeiro = null;
  if (!emailValido(email)) { mostrarErro("eEmail", "Digite um e-mail válido."); primeiro = "eEmail"; }
  if (senha.length < 1) { mostrarErro("eSenha", "Digite a senha."); primeiro = primeiro || "eSenha"; }
  if (primeiro) { document.querySelector("#" + primeiro).focus(); return; }

  try {
    iniciarSessao(await api.post("/auth/login", { email: email, senha: senha, tipo: tipoSelecionado() }));
  } catch (falha) {
    // 401 = e-mail ou senha errados; 403 = conta do outro tipo (cliente x loja).
    mostrarErro("eSenha", falha.message);
    document.querySelector("#eSenha").focus();
  }
});

// Alternar entre "Criar conta" e "Entrar".
document.querySelector("#irParaEntrar").addEventListener("click", function () {
  formCadastro.hidden = true;
  formEntrar.hidden = false;
  limparErros();
  document.querySelector("#eEmail").focus();
});
document.querySelector("#irParaCadastro").addEventListener("click", function () {
  formEntrar.hidden = true;
  formCadastro.hidden = false;
  limparErros();
});

// Login com Google não existe aqui: avisamos que é só de enfeite (Figura 3).
document.querySelector("#botaoGoogle").addEventListener("click", function () {
  mostrarAviso("Simulado: o protótipo não conecta com o Google.");
});

// Atalhos de demonstração (o servidor só aceita com ENABLE_DEMO=true).
async function entrarDemo(tipo) {
  try { iniciarSessao(await api.post("/auth/demo", { tipo: tipo })); }
  catch (falha) { mostrarAviso(falha.message); }
}
document.querySelector("#demoCliente").addEventListener("click", function () { entrarDemo("cliente"); });
document.querySelector("#demoLoja").addEventListener("click", function () { entrarDemo("loja"); });

document.querySelector("#botaoResetar").addEventListener("click", async function () {
  if (window.confirm("Apagar tudo e voltar aos dados de demonstração?")) {
    try {
      await resetarDados();
      encerrarSessao();
      mostrarSessaoAtiva();
      mostrarAviso("Dados de demonstração restaurados.");
    } catch (falha) { mostrarAviso(falha.message); }
  }
});

// ---------- Banner "você já está logado" ----------
function mostrarSessaoAtiva() {
  var sessao = lerSessao(tipoSelecionado());
  var caixa = document.querySelector("#sessaoAtiva");
  if (!sessao) { caixa.hidden = true; return; }
  var nome = sessao.tipo === "loja" ? (sessao.lojaNome || "loja") : sessao.nome;
  document.querySelector("#sessaoNome").textContent = nome;
  document.querySelector("#sessaoLink").href = sessao.tipo === "loja" ? "loja.html" : "cliente.html";
  caixa.hidden = false;
}

document.querySelector("#botaoSair").addEventListener("click", function () {
  encerrarSessao(tipoSelecionado());
  mostrarSessaoAtiva();
});

// ---------- Início ----------
// Bairros e configuração vêm do servidor; os atalhos de demonstração só aparecem
// se o servidor estiver com ENABLE_DEMO=true.
atualizarTipo();
mostrarSessaoAtiva();
carregarReferencias().then(function () {
  preencherRegioes();
  document.querySelector(".demo").hidden = !CONFIG_SERVIDOR.demo;
}).catch(function (falha) {
  preencherRegioes(); // usa os bairros padrão de dados.js
  document.querySelector(".demo").hidden = true;
  mostrarAviso(falha.message);
});
