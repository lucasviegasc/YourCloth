'use strict';
const db = require('../config/db');

async function listar(usuarioId) {
  const { rows } = await db.query(
    `SELECT id, tipo, lida, (extract(epoch FROM criado_em) * 1000)::bigint AS data, texto
       FROM notificacoes WHERE usuario_id = $1 ORDER BY criado_em DESC, id DESC LIMIT 100`, [usuarioId]);
  return rows;
}

async function marcarTodasLidas(usuarioId) {
  await db.query('UPDATE notificacoes SET lida = TRUE WHERE usuario_id = $1 AND NOT lida', [usuarioId]);
}

async function contarNaoLidas(usuarioId) {
  const { rows } = await db.query(
    'SELECT count(*) AS n FROM notificacoes WHERE usuario_id = $1 AND NOT lida', [usuarioId]);
  return rows[0].n;
}

// As funções abaixo recebem o "cliente" da transação para ficarem atômicas com a ação que as gerou.
async function criar(c, usuarioId, tipo, texto) {
  await c.query('INSERT INTO notificacoes (usuario_id, tipo, texto) VALUES ($1, $2, $3)', [usuarioId, tipo, texto]);
}

// RF9: avisa quem favoritou a loja (produto novo ou promoção).
async function avisarSeguidores(c, lojaId, texto) {
  await c.query(
    `INSERT INTO notificacoes (usuario_id, tipo, texto)
     SELECT usuario_id, 'loja', $2 FROM favoritos WHERE estabelecimento_id = $1`, [lojaId, texto]);
}

module.exports = { listar, marcarTodasLidas, contarNaoLidas, criar, avisarSeguidores };
