'use strict';
const carrinho = require('../models/carrinho');
const favoritos = require('../models/favoritos');
const pedidosModel = require('../models/pedidos');
const notificacoes = require('../models/notificacoes');
const lojas = require('../models/lojas');
const pedidos = require('../services/pedidos');
const conta = require('../services/conta');
const { ErroHttp } = require('../middlewares/erros');

exports.listarCarrinho = async (req, res) => res.json(await carrinho.listar(req.usuario.id));
exports.adicionarAoCarrinho = async (req, res) => {
  await carrinho.adicionar(req.usuario.id, req.dados.body);
  res.status(201).json(await carrinho.listar(req.usuario.id));
};
exports.alterarItem = async (req, res) => {
  await carrinho.definirQuantidade(req.usuario.id, req.dados.params.itemId, req.dados.body.quantidade);
  res.json(await carrinho.listar(req.usuario.id));
};
exports.limparCarrinho = async (req, res) => { await carrinho.limpar(req.usuario.id); res.status(204).end(); };

exports.listarFavoritos = async (req, res) => res.json(await favoritos.ids(req.usuario.id));
exports.favoritar = async (req, res) => {
  if (!(await lojas.buscar(req.dados.params.lojaId))) throw new ErroHttp(404, 'Loja não encontrada.');
  await favoritos.adicionar(req.usuario.id, req.dados.params.lojaId);
  res.json(await favoritos.ids(req.usuario.id));
};
exports.desfavoritar = async (req, res) => {
  await favoritos.remover(req.usuario.id, req.dados.params.lojaId);
  res.json(await favoritos.ids(req.usuario.id));
};

exports.finalizarPedido = async (req, res) => res.status(201).json(await pedidos.finalizar(req.usuario, req.dados.body));
exports.listarPedidos = async (req, res) => res.json(await pedidosModel.doCliente(req.usuario.id));
exports.buscarPedido = async (req, res) => {
  const p = await pedidosModel.doClientePorId(req.usuario.id, req.dados.params.id);
  if (!p) throw new ErroHttp(404, 'Pedido não encontrado.');
  res.json(p);
};
exports.avaliar = async (req, res) =>
  res.status(201).json(await pedidos.avaliar(req.usuario, req.dados.params.id, req.dados.body));

exports.listarNotificacoes = async (req, res) => res.json(await notificacoes.listar(req.usuario.id));
exports.lerNotificacoes = async (req, res) => { await notificacoes.marcarTodasLidas(req.usuario.id); res.status(204).end(); };

exports.recomendacoes = async (req, res) =>
  res.json({ pontosCategorias: await pedidosModel.pontosPorCategoria(req.usuario.id) });

exports.meusDados = async (req, res) => res.json(await conta.exportar(req.usuario));
exports.excluirConta = async (req, res) => { await conta.excluir(req.usuario, req.dados.body.senha); res.status(204).end(); };
