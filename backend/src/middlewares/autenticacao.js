'use strict';
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const db = require('../config/db');
const { ErroHttp } = require('./erros');

// Gera o token (JWT HS256). Só o id e o papel vão dentro dele.
function gerarToken(usuario) {
  return jwt.sign({ papel: usuario.papel }, env.jwtSecret, {
    subject: String(usuario.id), expiresIn: env.jwtExpiraEm, algorithm: 'HS256'
  });
}

async function identificar(req) {
  const cabecalho = req.headers.authorization || '';
  const [tipo, token] = cabecalho.split(' ');
  if (tipo !== 'Bearer' || !token) return null;
  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  } catch (_) {
    throw new ErroHttp(401, 'Sessão expirada ou inválida. Entre novamente.');
  }
  const { rows } = await db.query(
    'SELECT id, nome, email, papel FROM usuarios WHERE id = $1 AND ativo', [Number(payload.sub)]);
  if (!rows[0]) throw new ErroHttp(401, 'Sessão expirada ou inválida. Entre novamente.');
  return rows[0];
}

// Exige "Authorization: Bearer <token>" válido e usuário ainda ativo no banco.
async function autenticar(req, res, next) {
  req.usuario = await identificar(req);
  if (!req.usuario) throw new ErroHttp(401, 'Faça login para continuar.');
  next();
}

// Rotas públicas que aproveitam o login quando existe (ex.: contar visualização).
async function autenticarOpcional(req, res, next) {
  try { req.usuario = await identificar(req); } catch (_) { req.usuario = null; }
  next();
}

// Controle de permissões por papel: exigirPapel('lojista'), exigirPapel('cliente').
const exigirPapel = (papel) => (req, res, next) => {
  if (!req.usuario || req.usuario.papel !== papel) {
    throw new ErroHttp(403, papel === 'lojista'
      ? 'Área exclusiva de lojistas.' : 'Área exclusiva de clientes.');
  }
  next();
};

// Para o lojista: descobre a loja dele (sempre pela sessão, nunca por parâmetro do cliente).
async function carregarLoja(req, res, next) {
  const { rows } = await db.query('SELECT id FROM estabelecimentos WHERE lojista_id = $1', [req.usuario.id]);
  if (!rows[0]) throw new ErroHttp(403, 'Este lojista ainda não possui loja cadastrada.');
  req.lojaId = rows[0].id;
  next();
}

module.exports = { gerarToken, autenticar, autenticarOpcional, exigirPapel, carregarLoja };
