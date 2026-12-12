'use strict';
const db = require('../config/db');
const { ErroHttp } = require('../middlewares/erros');

async function garantirCarrinho(usuarioId, c = db) {
  const { rows } = await c.query(
    `INSERT INTO carrinhos (usuario_id) VALUES ($1)
     ON CONFLICT (usuario_id) DO UPDATE SET atualizado_em = now() RETURNING id`, [usuarioId]);
  return rows[0].id;
}

// Mesmo formato do protótipo: { produtoId, tamanho, cor, qtd } (+ id do item).
async function listar(usuarioId) {
  const { rows } = await db.query(
    `SELECT ci.id, ci.produto_id AS "produtoId", ci.tamanho, ci.cor, ci.quantidade AS qtd
       FROM carrinho_itens ci JOIN carrinhos ca ON ca.id = ci.carrinho_id
      WHERE ca.usuario_id = $1 ORDER BY ci.id`, [usuarioId]);
  return rows;
}

async function adicionar(usuarioId, { produtoId, tamanho, cor }) {
  return db.transacao(async (c) => {
    const { rows } = await c.query(
      `SELECT p.tamanhos, p.cores, es.quantidade AS estoque
         FROM produtos p JOIN estoque es ON es.produto_id = p.id WHERE p.id = $1`, [produtoId]);
    const p = rows[0];
    if (!p) throw new ErroHttp(404, 'Esse produto não existe mais.');
    if (!p.tamanhos.includes(tamanho) || !p.cores.includes(cor)) {
      throw new ErroHttp(400, 'Tamanho ou cor indisponível para este produto.');
    }
    if (p.estoque <= 0) throw new ErroHttp(409, 'Produto esgotado.');
    const carrinhoId = await garantirCarrinho(usuarioId, c);
    const atual = await c.query(
      `SELECT id, quantidade FROM carrinho_itens
        WHERE carrinho_id = $1 AND produto_id = $2 AND tamanho = $3 AND cor = $4 FOR UPDATE`,
      [carrinhoId, produtoId, tamanho, cor]);
    if (atual.rows[0]) {
      if (atual.rows[0].quantidade >= p.estoque) throw new ErroHttp(409, 'Você já pegou todo o estoque disponível.');
      await c.query('UPDATE carrinho_itens SET quantidade = quantidade + 1 WHERE id = $1', [atual.rows[0].id]);
    } else {
      await c.query(
        'INSERT INTO carrinho_itens (carrinho_id, produto_id, tamanho, cor, quantidade) VALUES ($1,$2,$3,$4,1)',
        [carrinhoId, produtoId, tamanho, cor]);
    }
  });
}

// quantidade = 0 remove o item. Só mexe em itens do carrinho do próprio usuário.
async function definirQuantidade(usuarioId, itemId, quantidade) {
  return db.transacao(async (c) => {
    const { rows } = await c.query(
      `SELECT ci.id, es.quantidade AS estoque
         FROM carrinho_itens ci
         JOIN carrinhos ca ON ca.id = ci.carrinho_id
         JOIN estoque es ON es.produto_id = ci.produto_id
        WHERE ci.id = $1 AND ca.usuario_id = $2 FOR UPDATE OF ci`, [itemId, usuarioId]);
    if (!rows[0]) throw new ErroHttp(404, 'Item não encontrado no carrinho.');
    if (quantidade === 0) {
      await c.query('DELETE FROM carrinho_itens WHERE id = $1', [itemId]);
    } else if (quantidade > rows[0].estoque) {
      throw new ErroHttp(409, 'Sem mais unidades em estoque.');
    } else {
      await c.query('UPDATE carrinho_itens SET quantidade = $2 WHERE id = $1', [itemId, quantidade]);
    }
  });
}

async function limpar(usuarioId, c = db) {
  await c.query(
    `DELETE FROM carrinho_itens WHERE carrinho_id IN (SELECT id FROM carrinhos WHERE usuario_id = $1)`, [usuarioId]);
}

module.exports = { listar, adicionar, definirQuantidade, limpar };
