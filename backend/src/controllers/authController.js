'use strict';
const auth = require('../services/auth');
const usuarios = require('../models/usuarios');
const lojas = require('../models/lojas');
const env = require('../config/env');
const { ErroHttp } = require('../middlewares/erros');

exports.cadastrarCliente = async (req, res) => res.status(201).json(await auth.cadastrarCliente(req.dados.body));
exports.cadastrarLoja = async (req, res) => res.status(201).json(await auth.cadastrarLoja(req.dados.body));
exports.login = async (req, res) => res.json(await auth.entrar(req.dados.body));

exports.demo = async (req, res) => {
  if (!env.habilitarDemo) throw new ErroHttp(404, 'Rota não encontrada.');
  res.json(await auth.entrarDemo(req.dados.body.tipo));
};

// Quem sou eu (o front usa ao abrir uma página para confirmar que o token ainda vale).
exports.eu = async (req, res) => {
  const u = req.usuario;
  const loja = u.papel === 'lojista' ? await usuarios.lojaDoUsuario(u.id) : null;
  res.json({
    id: u.id, nome: u.nome, email: u.email, tipo: u.papel === 'lojista' ? 'loja' : 'cliente',
    lojaId: loja ? loja.id : undefined, lojaNome: loja ? loja.nome : undefined
  });
};

exports.atualizarPerfil = async (req, res) => {
  const u = await usuarios.atualizarCliente(req.usuario.id, req.dados.body);
  res.json({ id: u.id, nome: u.nome, email: u.email, tipo: 'cliente' });
};

exports.minhaLoja = async (req, res) => res.json(await lojas.daLojista(req.usuario.id));
