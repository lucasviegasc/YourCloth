'use strict';
const db = require('../config/db');
const fmt = require('./formato');

const COLUNAS = `e.id, e.nome, e.segmento, e.regiao_id AS regiao, e.endereco, e.horario,
  e.telefone, e.descricao, e.latitude, e.longitude`;

// Formato público (o que o cliente vê). CNPJ e e-mail comercial ficam de fora.
function publica(l) {
  return { ...l, telefone: fmt.telefone(l.telefone) };
}

async function listar({ regiao } = {}) {
  const { rows } = await db.query(
    `SELECT ${COLUNAS} FROM estabelecimentos e WHERE ($1::text IS NULL OR e.regiao_id = $1) ORDER BY e.id`,
    [regiao || null]);
  return rows.map(publica);
}

async function buscar(id) {
  const { rows } = await db.query(`SELECT ${COLUNAS} FROM estabelecimentos e WHERE e.id = $1`, [id]);
  return rows[0] ? publica(rows[0]) : null;
}

// Lojas num raio (km) a partir de um ponto, da mais perto para a mais longe.
// Distância pela fórmula de haversine. As coordenadas do usuário só existem
// nesta requisição: não são gravadas nem registradas em log.
async function proximas({ lat, lon, raioKm, limite }) {
  const { rows } = await db.query(
    `SELECT * FROM (
       SELECT ${COLUNAS},
         6371 * 2 * asin(sqrt(
           power(sin(radians(e.latitude - $1) / 2), 2) +
           cos(radians($1)) * cos(radians(e.latitude)) * power(sin(radians(e.longitude - $2) / 2), 2)
         )) AS "distanciaKm"
       FROM estabelecimentos e
       WHERE e.latitude IS NOT NULL AND e.longitude IS NOT NULL
     ) t WHERE t."distanciaKm" <= $3 ORDER BY t."distanciaKm" LIMIT $4`,
    [lat, lon, raioKm, limite]);
  return rows.map((l) => ({ ...publica(l), distanciaKm: Math.round(l.distanciaKm * 100) / 100 }));
}

// Dados completos da loja do próprio lojista (inclui CNPJ e e-mail).
async function daLojista(usuarioId) {
  const { rows } = await db.query(
    `SELECT ${COLUNAS}, e.email, l.cnpj
       FROM estabelecimentos e JOIN lojistas l ON l.usuario_id = e.lojista_id
      WHERE e.lojista_id = $1`, [usuarioId]);
  const l = rows[0];
  return l ? { ...l, telefone: fmt.telefone(l.telefone), cnpj: fmt.cnpj(l.cnpj) } : null;
}

async function atualizar(id, d) {
  await db.query(
    `UPDATE estabelecimentos SET
       endereco  = COALESCE($2, endereco),
       horario   = COALESCE($3, horario),
       telefone  = COALESCE($4, telefone),
       descricao = COALESCE($5, descricao),
       latitude  = CASE WHEN $6 THEN $7 ELSE latitude END,
       longitude = CASE WHEN $8 THEN $9 ELSE longitude END
     WHERE id = $1`,
    [id, d.endereco ?? null, d.horario ?? null, d.telefone ?? null, d.descricao ?? null,
      d.latitude !== undefined, d.latitude ?? null, d.longitude !== undefined, d.longitude ?? null]);
}

module.exports = { listar, buscar, proximas, daLojista, atualizar };
