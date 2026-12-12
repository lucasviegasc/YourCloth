'use strict';
const db = require('../config/db');

async function ids(usuarioId) {
  const { rows } = await db.query(
    'SELECT estabelecimento_id FROM favoritos WHERE usuario_id = $1 ORDER BY criado_em', [usuarioId]);
  return rows.map((r) => r.estabelecimento_id);
}
async function adicionar(usuarioId, lojaId) {
  await db.query(
    'INSERT INTO favoritos (usuario_id, estabelecimento_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
    [usuarioId, lojaId]);
}
async function remover(usuarioId, lojaId) {
  await db.query('DELETE FROM favoritos WHERE usuario_id = $1 AND estabelecimento_id = $2', [usuarioId, lojaId]);
}
module.exports = { ids, adicionar, remover };
