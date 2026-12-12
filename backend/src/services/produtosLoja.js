'use strict';
const db = require('../config/db');
const produtos = require('../models/produtos');
const lojas = require('../models/lojas');
const notificacoes = require('../models/notificacoes');
const { ErroHttp } = require('../middlewares/erros');

const FUNDOS = ['#f2d6c4', '#d9e4d0', '#d6dbea', '#efe2b8', '#e8cfd8', '#cfe3e0'];
const preco = (v) => 'R$ ' + Number(v).toFixed(2).replace('.', ',');

// Troca a promoção ativa do produto (ou remove, se valor for null).
// Devolve true se o produto ENTROU em promoção agora.
async function definirPromocao(c, produtoId, valor, fimEm = null) {
  const antes = await c.query('SELECT 1 FROM promocoes WHERE produto_id = $1 AND ativa', [produtoId]);
  await c.query('UPDATE promocoes SET ativa = FALSE WHERE produto_id = $1 AND ativa', [produtoId]);
  if (valor == null) return false;
  await c.query(
    'INSERT INTO promocoes (produto_id, preco_promocional, fim_em) VALUES ($1, $2, $3)', [produtoId, valor, fimEm]);
  return antes.rowCount === 0;
}

async function categoriaOuErro(c, nome) {
  const id = await produtos.categoriaId(nome, c);
  if (!id) throw new ErroHttp(400, 'Categoria inválida.');
  return id;
}

async function criar(lojaId, d) {
  const id = await db.transacao(async (c) => {
    const categoriaId = await categoriaOuErro(c, d.categoria);
    const fundo = FUNDOS[Math.floor(Math.random() * FUNDOS.length)];
    const { rows } = await c.query(
      `INSERT INTO produtos (estabelecimento_id, categoria_id, nome, descricao, preco, tamanhos, cores, emoji, fundo)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
      [lojaId, categoriaId, d.nome, d.descricao, d.preco, d.tamanhos, d.cores, d.emoji, fundo]);
    const pid = rows[0].id;
    await c.query('INSERT INTO estoque (produto_id, quantidade) VALUES ($1, $2)', [pid, d.estoque]);
    if (d.precoPromo != null) await definirPromocao(c, pid, d.precoPromo);

    const loja = (await c.query('SELECT nome FROM estabelecimentos WHERE id = $1', [lojaId])).rows[0];
    await notificacoes.avisarSeguidores(c, lojaId, d.precoPromo != null
      ? `${loja.nome} colocou ${d.nome} em promoção (${preco(d.precoPromo)}).`
      : `${loja.nome} adicionou um produto novo: ${d.nome}.`);
    return pid;
  });
  return produtos.porId(id);
}

async function atualizar(lojaId, produtoId, d) {
  if (!(await produtos.pertenceALoja(produtoId, lojaId))) throw new ErroHttp(404, 'Produto não encontrado.');
  await db.transacao(async (c) => {
    const categoriaId = await categoriaOuErro(c, d.categoria);
    await c.query(
      `UPDATE produtos SET categoria_id=$2, nome=$3, descricao=$4, preco=$5, tamanhos=$6, cores=$7, emoji=$8
        WHERE id=$1`,
      [produtoId, categoriaId, d.nome, d.descricao, d.preco, d.tamanhos, d.cores, d.emoji]);
    await c.query('UPDATE estoque SET quantidade = $2, atualizado_em = now() WHERE produto_id = $1', [produtoId, d.estoque]);
    const entrouEmPromocao = await definirPromocao(c, produtoId, d.precoPromo ?? null);
    if (entrouEmPromocao) {
      const loja = (await c.query('SELECT nome FROM estabelecimentos WHERE id = $1', [lojaId])).rows[0];
      await notificacoes.avisarSeguidores(c, lojaId, `${loja.nome} colocou ${d.nome} em promoção (${preco(d.precoPromo)}).`);
    }
  });
  return produtos.porId(produtoId);
}

async function excluir(lojaId, produtoId) {
  if (!(await produtos.pertenceALoja(produtoId, lojaId))) throw new ErroHttp(404, 'Produto não encontrado.');
  await db.query('DELETE FROM produtos WHERE id = $1', [produtoId]);
}

// ---------- Promoções avulsas (com data de término) ----------
async function criarPromocao(lojaId, { produtoId, precoPromocional, fimEm }) {
  if (!(await produtos.pertenceALoja(produtoId, lojaId))) throw new ErroHttp(404, 'Produto não encontrado.');
  const p = await produtos.porId(produtoId);
  if (promocaoInvalida(precoPromocional, p.preco)) throw new ErroHttp(400, 'A promoção deve ser menor que o preço.');
  await db.transacao(async (c) => {
    const novo = await definirPromocao(c, produtoId, precoPromocional, fimEm);
    if (novo) {
      const loja = await lojas.buscar(lojaId);
      await notificacoes.avisarSeguidores(c, lojaId, `${loja.nome} colocou ${p.nome} em promoção (${preco(precoPromocional)}).`);
    }
  });
  return produtos.porId(produtoId);
}
const promocaoInvalida = (promo, normal) => promo >= normal;

async function listarPromocoes(lojaId) {
  const { rows } = await db.query(
    `SELECT pr.id, pr.produto_id AS "produtoId", p.nome AS produto, p.preco AS "precoNormal",
            pr.preco_promocional AS "precoPromocional", pr.inicio_em AS "inicioEm", pr.fim_em AS "fimEm"
       FROM promocoes pr JOIN produtos p ON p.id = pr.produto_id
      WHERE p.estabelecimento_id = $1 AND pr.ativa ORDER BY pr.criado_em DESC`, [lojaId]);
  return rows;
}

async function encerrarPromocao(lojaId, promocaoId) {
  const { rowCount } = await db.query(
    `UPDATE promocoes pr SET ativa = FALSE FROM produtos p
      WHERE pr.id = $1 AND p.id = pr.produto_id AND p.estabelecimento_id = $2 AND pr.ativa`, [promocaoId, lojaId]);
  if (!rowCount) throw new ErroHttp(404, 'Promoção não encontrada.');
}

module.exports = { criar, atualizar, excluir, criarPromocao, listarPromocoes, encerrarPromocao };
