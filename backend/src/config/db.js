'use strict';
const { Pool, types } = require('pg');
const env = require('./env');

// NUMERIC (oid 1700) chega como texto por padrão; convertemos para número
// porque os valores têm no máximo 2 casas e cabem com folga em um double.
types.setTypeParser(1700, (valor) => Number(valor));
// COUNT/SUM de BIGINT (oid 20) também viram número (contagens pequenas).
types.setTypeParser(20, (valor) => Number(valor));

const pool = new Pool({
  connectionString: env.databaseUrl,
  max: 10,
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : undefined
});

// Executa um bloco dentro de uma transação (BEGIN/COMMIT/ROLLBACK).
async function transacao(funcao) {
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    const resultado = await funcao(cliente);
    await cliente.query('COMMIT');
    return resultado;
  } catch (erro) {
    try { await cliente.query('ROLLBACK'); } catch (_) { /* conexão já caiu */ }
    throw erro;
  } finally {
    cliente.release();
  }
}

module.exports = { pool, transacao, query: (sql, params) => pool.query(sql, params) };
