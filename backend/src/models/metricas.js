'use strict';
const db = require('../config/db');

// Dashboard da loja (RF10), tudo calculado no banco.
// "Venda" = pedido que a loja já aceitou (confirmado em diante), sem contar o frete.
// tz = minutos de diferença para UTC, como em Date.getTimezoneOffset() do navegador
// (Brasil/Belém: 180), usado só para decidir em que "dia" cada pedido caiu.
async function daLoja(lojaId, tz) {
  const aceitos = `p.estabelecimento_id = $1 AND p.status IN ('confirmado','preparando','saiu','entregue')`;

  const resumo = (await db.query(
    `SELECT COALESCE(sum(subtotal), 0) AS vendas, count(*) AS pedidos FROM pedidos p WHERE ${aceitos}`, [lojaId])).rows[0];
  const vis = (await db.query(
    `SELECT count(*) AS n FROM produto_visualizacoes v JOIN produtos pr ON pr.id = v.produto_id
      WHERE pr.estabelecimento_id = $1`, [lojaId])).rows[0].n;
  const nota = (await db.query(
    `SELECT avg(a.nota) AS media FROM avaliacoes a JOIN produtos pr ON pr.id = a.produto_id
      WHERE pr.estabelecimento_id = $1`, [lojaId])).rows[0].media;

  const dias = (await db.query(
    `WITH d AS (
       SELECT generate_series(
         ((now() AT TIME ZONE 'UTC') - $2 * interval '1 minute')::date - 6,
         ((now() AT TIME ZONE 'UTC') - $2 * interval '1 minute')::date, interval '1 day')::date AS dia)
     SELECT to_char(d.dia, 'YYYY-MM-DD') AS data, extract(dow FROM d.dia)::int AS dow,
            COALESCE(sum(p.subtotal), 0) AS total
       FROM d LEFT JOIN pedidos p
         ON ${aceitos}
        AND ((p.criado_em AT TIME ZONE 'UTC') - $2 * interval '1 minute')::date = d.dia
      GROUP BY d.dia ORDER BY d.dia`, [lojaId, tz])).rows;

  const ranking = (await db.query(
    `SELECT i.nome, sum(i.quantidade) AS qtd
       FROM pedido_itens i JOIN pedidos p ON p.id = i.pedido_id
      WHERE ${aceitos} GROUP BY i.produto_id, i.nome ORDER BY qtd DESC, i.nome LIMIT 5`, [lojaId])).rows;

  const vendas = Number(resumo.vendas);
  const pedidos = Number(resumo.pedidos);
  return {
    vendas,
    pedidosAceitos: pedidos,
    ticketMedio: pedidos > 0 ? vendas / pedidos : 0,
    visualizacoes: vis,
    conversao: vis > 0 ? (pedidos / vis) * 100 : 0,
    notaMedia: nota == null ? 0 : Number(nota),
    vendasPorDia: dias,
    maisVendidos: ranking
  };
}

module.exports = { daLoja };
