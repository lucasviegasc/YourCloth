'use strict';
const db = require('../config/db');

// SELECT base: devolve o produto no MESMO formato que o front-end do protótipo já usava
// (lojaId, precoPromo, estoque, criadoEm em milissegundos...), mais a média das notas.
const BASE = `
  SELECT p.id, p.estabelecimento_id AS "lojaId", p.nome, c.nome AS categoria, p.preco,
         pr.preco_promocional AS "precoPromo", p.tamanhos, p.cores, p.emoji, p.fundo,
         es.quantidade AS estoque,
         (extract(epoch FROM p.criado_em) * 1000)::bigint AS "criadoEm",
         p.descricao,
         COALESCE(av.media, 0) AS media, COALESCE(av.total, 0) AS "totalAvaliacoes"
    FROM produtos p
    JOIN categorias c ON c.id = p.categoria_id
    JOIN estoque es ON es.produto_id = p.id
    JOIN estabelecimentos e ON e.id = p.estabelecimento_id
    LEFT JOIN promocoes pr ON pr.produto_id = p.id AND pr.ativa
         AND pr.inicio_em <= now() AND (pr.fim_em IS NULL OR pr.fim_em > now())
    LEFT JOIN LATERAL (SELECT avg(a.nota) AS media, count(*) AS total
                         FROM avaliacoes a WHERE a.produto_id = p.id) av ON TRUE`;

const PRECO_EFETIVO = 'COALESCE(pr.preco_promocional, p.preco)';
const ORDENS = {
  recentes: 'p.criado_em DESC, p.id DESC',
  preco_asc: `${PRECO_EFETIVO} ASC, p.id`,
  preco_desc: `${PRECO_EFETIVO} DESC, p.id`,
  avaliacao: 'COALESCE(av.media, 0) DESC, p.criado_em DESC'
};

// Escapa % e _ para a busca por texto não virar "curinga" do LIKE.
const escaparLike = (t) => t.replace(/[\\%_]/g, (m) => '\\' + m);

// Busca com todos os filtros (RF4). Cada filtro vira uma condição com parâmetro ($n):
// nada do que o usuário digita é concatenado no SQL.
async function buscar(f) {
  const onde = [];
  const valores = [];
  const param = (v) => { valores.push(v); return '$' + valores.length; };

  if (f.regiao) onde.push(`e.regiao_id = ${param(f.regiao)}`);
  if (f.lojaId) onde.push(`p.estabelecimento_id = ${param(f.lojaId)}`);
  if (f.categoria) onde.push(`c.nome = ${param(f.categoria)}`);
  if (f.tamanho) onde.push(`${param(f.tamanho)} = ANY(p.tamanhos)`);
  if (f.cor) onde.push(`${param(f.cor)} = ANY(p.cores)`);
  if (f.q) onde.push(`(p.nome || ' ' || c.nome || ' ' || p.descricao) ILIKE ${param('%' + escaparLike(f.q) + '%')}`);
  if (f.precoMin != null) onde.push(`${PRECO_EFETIVO} >= ${param(f.precoMin)}`);
  if (f.precoMax != null) onde.push(`${PRECO_EFETIVO} <= ${param(f.precoMax)}`);
  if (f.notaMin) onde.push(`COALESCE(av.media, 0) >= ${param(f.notaMin)}`);
  if (f.promocao) onde.push('pr.id IS NOT NULL');
  if (f.disponiveis) onde.push('es.quantidade > 0');

  const limite = f.limite || 100;
  const deslocamento = ((f.pagina || 1) - 1) * limite;
  const sql = `${BASE} ${onde.length ? 'WHERE ' + onde.join(' AND ') : ''}
    ORDER BY ${ORDENS[f.ordem] || ORDENS.recentes} LIMIT ${param(limite)} OFFSET ${param(deslocamento)}`;
  const { rows } = await db.query(sql, valores);
  return rows;
}

async function porId(id, cliente = db) {
  const { rows } = await cliente.query(`${BASE} WHERE p.id = $1`, [id]);
  return rows[0] || null;
}

async function porIds(ids, cliente = db) {
  if (!ids.length) return [];
  const { rows } = await cliente.query(`${BASE} WHERE p.id = ANY($1::int[])`, [ids]);
  return rows;
}

async function daLoja(lojaId) {
  const { rows } = await db.query(`${BASE} WHERE p.estabelecimento_id = $1 ORDER BY p.criado_em DESC, p.id DESC`, [lojaId]);
  return rows;
}

async function pertenceALoja(produtoId, lojaId) {
  const { rowCount } = await db.query(
    'SELECT 1 FROM produtos WHERE id = $1 AND estabelecimento_id = $2', [produtoId, lojaId]);
  return rowCount > 0;
}

async function categoriaId(nome, c = db) {
  const { rows } = await c.query('SELECT id FROM categorias WHERE nome = $1', [nome]);
  return rows[0] ? rows[0].id : null;
}

async function listarCategorias() {
  const { rows } = await db.query('SELECT id, nome FROM categorias ORDER BY id');
  return rows;
}

async function avaliacoesDoProduto(produtoId) {
  const { rows } = await db.query(
    `SELECT id, produto_id AS "produtoId", nota, autor_nome AS autor, com_foto AS foto,
            (extract(epoch FROM criado_em) * 1000)::bigint AS data, comentario
       FROM avaliacoes WHERE produto_id = $1 ORDER BY criado_em DESC`, [produtoId]);
  return rows;
}

async function registrarVisualizacao(produtoId, usuarioId) {
  await db.query(
    `INSERT INTO produto_visualizacoes (produto_id, usuario_id)
     SELECT id, $2 FROM produtos WHERE id = $1`, [produtoId, usuarioId || null]);
}

module.exports = { buscar, porId, porIds, daLoja, pertenceALoja, categoriaId, listarCategorias,
  avaliacoesDoProduto, registrarVisualizacao };
