'use strict';
const db = require('../config/db');

// Pedido no formato do protótipo (itens, historico e avaliados já embutidos).
const BASE = `
  SELECT p.id, p.estabelecimento_id AS "lojaId", p.cliente_nome AS cliente, p.entrega, p.endereco,
         p.pagamento, p.status, p.subtotal, p.frete, p.total,
         (extract(epoch FROM p.criado_em) * 1000)::bigint AS "criadoEm",
         COALESCE((SELECT json_agg(json_build_object('produtoId', i.produto_id, 'nome', i.nome,
                     'preco', i.preco, 'qtd', i.quantidade, 'tamanho', i.tamanho, 'cor', i.cor) ORDER BY i.id)
                     FROM pedido_itens i WHERE i.pedido_id = p.id), '[]'::json) AS itens,
         COALESCE((SELECT json_agg(json_build_object('status', h.status,
                     'data', (extract(epoch FROM h.criado_em) * 1000)::bigint) ORDER BY h.criado_em, h.id)
                     FROM pedido_historico h WHERE h.pedido_id = p.id), '[]'::json) AS historico,
         COALESCE((SELECT json_agg(a.produto_id) FROM avaliacoes a WHERE a.pedido_id = p.id), '[]'::json) AS avaliados
    FROM pedidos p`;

async function doCliente(usuarioId, c = db) {
  const { rows } = await c.query(`${BASE} WHERE p.usuario_id = $1 ORDER BY p.criado_em DESC, p.id DESC`, [usuarioId]);
  return rows;
}
async function doClientePorId(usuarioId, id, c = db) {
  const { rows } = await c.query(`${BASE} WHERE p.usuario_id = $1 AND p.id = $2`, [usuarioId, id]);
  return rows[0] || null;
}
async function daLoja(lojaId) {
  const { rows } = await db.query(`${BASE} WHERE p.estabelecimento_id = $1 ORDER BY p.criado_em DESC, p.id DESC`, [lojaId]);
  return rows;
}
async function daLojaPorId(lojaId, id, c = db) {
  const { rows } = await c.query(`${BASE} WHERE p.estabelecimento_id = $1 AND p.id = $2`, [lojaId, id]);
  return rows[0] || null;
}
async function porIdsDoCliente(usuarioId, ids, c = db) {
  const { rows } = await c.query(`${BASE} WHERE p.usuario_id = $1 AND p.id = ANY($2::int[]) ORDER BY p.id`, [usuarioId, ids]);
  return rows;
}

// Recomendação simples (RF3): pontos por CATEGORIA a partir do histórico do cliente.
//   ver um produto ........................ 1 ponto
//   comprar um produto (pedido não recusado) 3 pontos
//   cada produto de loja favorita .......... 1 ponto
// O front ordena os produtos pela pontuação da categoria (mais novo desempata).
async function pontosPorCategoria(usuarioId) {
  const { rows } = await db.query(
    `SELECT cat AS categoria, sum(pts)::int AS pontos FROM (
       SELECT c.nome AS cat, count(*) AS pts
         FROM produto_visualizacoes v JOIN produtos p ON p.id = v.produto_id
         JOIN categorias c ON c.id = p.categoria_id
        WHERE v.usuario_id = $1 GROUP BY c.nome
       UNION ALL
       SELECT c.nome, 3 * count(*)
         FROM pedido_itens i JOIN pedidos pe ON pe.id = i.pedido_id
         JOIN produtos p ON p.id = i.produto_id JOIN categorias c ON c.id = p.categoria_id
        WHERE pe.usuario_id = $1 AND pe.status <> 'recusado' GROUP BY c.nome
       UNION ALL
       SELECT c.nome, count(*)
         FROM favoritos f JOIN produtos p ON p.estabelecimento_id = f.estabelecimento_id
         JOIN categorias c ON c.id = p.categoria_id
        WHERE f.usuario_id = $1 GROUP BY c.nome
     ) t GROUP BY cat`, [usuarioId]);
  const pontos = {};
  rows.forEach((r) => { pontos[r.categoria] = r.pontos; });
  return pontos;
}

module.exports = { doCliente, doClientePorId, daLoja, daLojaPorId, porIdsDoCliente, pontosPorCategoria };
