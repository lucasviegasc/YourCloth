'use strict';
const db = require('../config/db');
const { ErroHttp } = require('../middlewares/erros');

async function buscarPorEmail(email) {
  const { rows } = await db.query(
    'SELECT id, nome, email, senha_hash, papel FROM usuarios WHERE email = $1 AND ativo', [email]);
  return rows[0] || null;
}

async function criarCliente({ nome, email, senhaHash, telefone }) {
  const { rows } = await db.query(
    `INSERT INTO usuarios (nome, email, senha_hash, papel, telefone)
     VALUES ($1, $2, $3, 'cliente', $4) RETURNING id, nome, email, papel`,
    [nome, email, senhaHash, telefone]);
  return rows[0];
}

// Cria usuário + lojista + estabelecimento de uma vez (tudo ou nada).
async function criarLojista({ nome, email, senhaHash, telefone, cnpj, segmento, regiao, descricao }) {
  return db.transacao(async (c) => {
    const reg = await c.query('SELECT 1 FROM regioes WHERE id = $1', [regiao]);
    if (!reg.rowCount) throw new ErroHttp(400, 'Bairro/região inválido.');
    const u = await c.query(
      `INSERT INTO usuarios (nome, email, senha_hash, papel, telefone)
       VALUES ($1, $2, $3, 'lojista', $4) RETURNING id, nome, email, papel`,
      [`Responsável ${nome}`, email, senhaHash, telefone]);
    await c.query('INSERT INTO lojistas (usuario_id, cnpj) VALUES ($1, $2)', [u.rows[0].id, cnpj]);
    const e = await c.query(
      `INSERT INTO estabelecimentos (lojista_id, nome, segmento, regiao_id, telefone, email, descricao,
                                     endereco, horario)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'Endereço a informar', 'Seg a Sáb, 9h às 18h') RETURNING id`,
      [u.rows[0].id, nome, segmento, regiao, telefone, email, descricao]);
    return { ...u.rows[0], loja: { id: e.rows[0].id, nome } };
  });
}

// { id, nome } da loja do lojista (ou null).
async function lojaDoUsuario(usuarioId) {
  const { rows } = await db.query('SELECT id, nome FROM estabelecimentos WHERE lojista_id = $1', [usuarioId]);
  return rows[0] || null;
}

async function atualizarCliente(id, { nome, telefone }) {
  const { rows } = await db.query(
    `UPDATE usuarios SET nome = COALESCE($2, nome), telefone = COALESCE($3, telefone)
      WHERE id = $1 RETURNING id, nome, email, papel`, [id, nome ?? null, telefone ?? null]);
  return rows[0];
}

module.exports = { buscarPorEmail, criarCliente, criarLojista, lojaDoUsuario, atualizarCliente };
