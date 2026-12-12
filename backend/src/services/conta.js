'use strict';
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const pedidosModel = require('../models/pedidos');
const notificacoes = require('../models/notificacoes');
const favoritos = require('../models/favoritos');
const { ErroHttp } = require('../middlewares/erros');

// LGPD art. 18, II e V: o titular pode obter uma cópia dos seus dados.
async function exportar(usuario) {
  const u = (await db.query(
    `SELECT nome, email, telefone, criado_em AS "criadoEm" FROM usuarios WHERE id = $1`, [usuario.id])).rows[0];
  const avaliacoes = (await db.query(
    `SELECT produto_id AS "produtoId", nota, comentario, criado_em AS "criadoEm"
       FROM avaliacoes WHERE usuario_id = $1 ORDER BY criado_em`, [usuario.id])).rows;
  return {
    geradoEm: new Date().toISOString(),
    usuario: u,
    lojasFavoritas: await favoritos.ids(usuario.id),
    pedidos: await pedidosModel.doCliente(usuario.id),
    avaliacoes,
    notificacoes: await notificacoes.listar(usuario.id)
  };
}

// LGPD art. 18, VI: eliminação dos dados. Exige a senha (evita exclusão por token roubado).
// Pedidos e avaliações permanecem de forma ANÔNIMA (a loja precisa do histórico de vendas).
async function excluir(usuario, senha) {
  const { rows } = await db.query('SELECT senha_hash FROM usuarios WHERE id = $1', [usuario.id]);
  if (!rows[0] || !(await bcrypt.compare(senha, rows[0].senha_hash))) throw new ErroHttp(401, 'Senha incorreta.');
  await db.transacao(async (c) => {
    await c.query(`UPDATE pedidos SET cliente_nome = 'Cliente removido', endereco = CASE WHEN entrega = 'entrega' THEN 'Removido a pedido do titular' ELSE '' END WHERE usuario_id = $1`, [usuario.id]);
    await c.query(`UPDATE avaliacoes SET autor_nome = 'Cliente removido' WHERE usuario_id = $1`, [usuario.id]);
    await c.query('DELETE FROM usuarios WHERE id = $1', [usuario.id]); // cascata: carrinho, favoritos, avisos
  });
}

module.exports = { exportar, excluir };
