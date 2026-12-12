'use strict';
const produtos = require('../models/produtos');
const pedidosModel = require('../models/pedidos');
const metricas = require('../models/metricas');
const lojas = require('../models/lojas');
const pedidos = require('../services/pedidos');
const loja = require('../services/produtosLoja');

exports.pedidos = async (req, res) => res.json(await pedidosModel.daLoja(req.lojaId));
exports.mudarStatus = async (req, res) =>
  res.json(await pedidos.mudarStatus(req.lojaId, req.dados.params.id, req.dados.body.status));

exports.produtos = async (req, res) => res.json(await produtos.daLoja(req.lojaId));
exports.criarProduto = async (req, res) => res.status(201).json(await loja.criar(req.lojaId, req.dados.body));
exports.atualizarProduto = async (req, res) =>
  res.json(await loja.atualizar(req.lojaId, req.dados.params.id, req.dados.body));
exports.excluirProduto = async (req, res) => { await loja.excluir(req.lojaId, req.dados.params.id); res.status(204).end(); };

exports.promocoes = async (req, res) => res.json(await loja.listarPromocoes(req.lojaId));
exports.criarPromocao = async (req, res) => res.status(201).json(await loja.criarPromocao(req.lojaId, req.dados.body));
exports.encerrarPromocao = async (req, res) => { await loja.encerrarPromocao(req.lojaId, req.dados.params.id); res.status(204).end(); };

exports.metricas = async (req, res) => res.json(await metricas.daLoja(req.lojaId, req.dados.query.tz));

exports.minhaLoja = async (req, res) => res.json(await lojas.daLojista(req.usuario.id));
exports.atualizarLoja = async (req, res) => {
  await lojas.atualizar(req.lojaId, req.dados.body);
  res.json(await lojas.daLojista(req.usuario.id));
};
