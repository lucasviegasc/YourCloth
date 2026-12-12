'use strict';
const { Router } = require('express');
const v = require('../validacao');
const { validar } = require('../middlewares/validar');
const { autenticar, autenticarOpcional, exigirPapel, carregarLoja } = require('../middlewares/autenticacao');
const { limiteAuth } = require('../middlewares/seguranca');
const auth = require('../controllers/authController');
const catalogo = require('../controllers/catalogoController');
const cliente = require('../controllers/clienteController');
const lojista = require('../controllers/lojistaController');
const demo = require('../controllers/demoController');

const r = Router();

// ---------- Públicas ----------
r.get('/saude', catalogo.saude);
r.get('/config', catalogo.config);
r.get('/regioes', catalogo.regioes);
r.get('/categorias', catalogo.categorias);
r.get('/lojas', validar({ query: v.listaLojas }), catalogo.listarLojas);
r.get('/lojas/proximas', validar({ query: v.lojasProximas }), catalogo.lojasProximas);
r.get('/lojas/:id', validar({ params: v.params.id }), catalogo.buscarLoja);
r.get('/produtos', validar({ query: v.buscaProdutos }), catalogo.buscarProdutos);
r.get('/produtos/:id', validar({ params: v.params.id }), catalogo.buscarProduto);
r.get('/produtos/:id/avaliacoes', validar({ params: v.params.id }), catalogo.avaliacoes);
r.post('/produtos/:id/visualizacao', autenticarOpcional, validar({ params: v.params.id }), catalogo.visualizacao);

// ---------- Autenticação ----------
r.post('/auth/cadastro/cliente', limiteAuth, validar({ body: v.cadastroCliente }), auth.cadastrarCliente);
r.post('/auth/cadastro/loja', limiteAuth, validar({ body: v.cadastroLoja }), auth.cadastrarLoja);
r.post('/auth/login', limiteAuth, validar({ body: v.login }), auth.login);
r.post('/auth/demo', limiteAuth, validar({ body: v.demo }), auth.demo);
r.get('/auth/eu', autenticar, auth.eu);
r.post('/demo/resetar', limiteAuth, demo.resetar);

// ---------- Cliente (papel "cliente") ----------
const c = Router();
c.use(autenticar, exigirPapel('cliente'));
c.get('/carrinho', cliente.listarCarrinho);
c.post('/carrinho/itens', validar({ body: v.itemCarrinho }), cliente.adicionarAoCarrinho);
c.patch('/carrinho/itens/:itemId', validar({ params: v.params.itemId, body: v.quantidadeCarrinho }), cliente.alterarItem);
c.delete('/carrinho', cliente.limparCarrinho);
c.get('/favoritos', cliente.listarFavoritos);
c.put('/favoritos/:lojaId', validar({ params: v.params.lojaId }), cliente.favoritar);
c.delete('/favoritos/:lojaId', validar({ params: v.params.lojaId }), cliente.desfavoritar);
c.get('/pedidos', cliente.listarPedidos);
c.post('/pedidos', validar({ body: v.checkout }), cliente.finalizarPedido);
c.get('/pedidos/:id', validar({ params: v.params.id }), cliente.buscarPedido);
c.post('/pedidos/:id/avaliacoes', validar({ params: v.params.id, body: v.avaliacao }), cliente.avaliar);
c.get('/notificacoes', cliente.listarNotificacoes);
c.post('/notificacoes/lidas', cliente.lerNotificacoes);
c.get('/recomendacoes', cliente.recomendacoes);
c.get('/meus-dados', cliente.meusDados);
c.delete('/conta', validar({ body: v.exclusaoConta }), cliente.excluirConta);
c.patch('/perfil', validar({ body: v.perfilCliente }), auth.atualizarPerfil);
r.use('/cliente', c);

// ---------- Lojista (papel "lojista"; a loja vem sempre da sessão) ----------
const l = Router();
l.use(autenticar, exigirPapel('lojista'), carregarLoja);
l.get('/pedidos', lojista.pedidos);
l.patch('/pedidos/:id/status', validar({ params: v.params.id, body: v.statusPedido }), lojista.mudarStatus);
l.get('/produtos', lojista.produtos);
l.post('/produtos', validar({ body: v.produto }), lojista.criarProduto);
l.put('/produtos/:id', validar({ params: v.params.id, body: v.produto }), lojista.atualizarProduto);
l.delete('/produtos/:id', validar({ params: v.params.id }), lojista.excluirProduto);
l.get('/promocoes', lojista.promocoes);
l.post('/promocoes', validar({ body: v.promocao }), lojista.criarPromocao);
l.delete('/promocoes/:id', validar({ params: v.params.id }), lojista.encerrarPromocao);
l.get('/metricas', validar({ query: v.metricas }), lojista.metricas);
l.get('/loja', lojista.minhaLoja);
l.patch('/loja', validar({ body: v.perfilLoja }), lojista.atualizarLoja);
r.use('/lojista', l);

module.exports = r;
