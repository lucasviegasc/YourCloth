'use strict';
const produtos = require('../models/produtos');
const lojas = require('../models/lojas');
const db = require('../config/db');
const env = require('../config/env');
const { ErroHttp } = require('../middlewares/erros');

exports.config = (req, res) => res.json({ demo: env.habilitarDemo, freteEntrega: env.freteEntrega });

exports.saude = async (req, res) => {
  await db.query('SELECT 1');
  res.json({ status: 'ok' });
};

exports.regioes = async (req, res) => {
  const { rows } = await db.query('SELECT id, nome, latitude AS lat, longitude AS lon FROM regioes ORDER BY nome');
  res.json(rows);
};
exports.categorias = async (req, res) => res.json((await produtos.listarCategorias()).map((c) => c.nome));

exports.listarLojas = async (req, res) => res.json(await lojas.listar(req.dados.query));
exports.lojasProximas = async (req, res) => res.json(await lojas.proximas(req.dados.query));
exports.buscarLoja = async (req, res) => {
  const loja = await lojas.buscar(req.dados.params.id);
  if (!loja) throw new ErroHttp(404, 'Loja não encontrada.');
  res.json(loja);
};

exports.buscarProdutos = async (req, res) => res.json(await produtos.buscar(req.dados.query));
exports.buscarProduto = async (req, res) => {
  const p = await produtos.porId(req.dados.params.id);
  if (!p) throw new ErroHttp(404, 'Produto não encontrado.');
  res.json(p);
};
exports.avaliacoes = async (req, res) => res.json(await produtos.avaliacoesDoProduto(req.dados.params.id));

// RF3/RF10: conta uma visualização (anônima ou do cliente logado).
exports.visualizacao = async (req, res) => {
  await produtos.registrarVisualizacao(req.dados.params.id, req.usuario ? req.usuario.id : null);
  res.status(204).end();
};
