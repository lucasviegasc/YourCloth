'use strict';
// Carrega os dados fictícios de demonstração (database/seed.sql).
// ATENÇÃO: apaga os dados existentes das tabelas do app. Só para desenvolvimento/demonstração.
const fs = require('node:fs');
const path = require('node:path');

const ARQUIVO = path.resolve(__dirname, '../../../database/seed.sql');

async function semear(pool) {
  const sql = fs.readFileSync(ARQUIVO, 'utf8');
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    await cliente.query(sql);
    await cliente.query('COMMIT');
  } catch (erro) {
    await cliente.query('ROLLBACK');
    throw erro;
  } finally {
    cliente.release();
  }
}

module.exports = { semear };

if (require.main === module) {
  const env = require('./env');
  const { pool } = require('./db');
  (async () => {
    if (env.producao && process.env.PERMITIR_SEED_EM_PRODUCAO !== 'sim') {
      throw new Error('O seed apaga dados e usa contas fictícias com senha conhecida: bloqueado em produção.');
    }
    await semear(pool);
    console.log('Dados de demonstração carregados (Bragança-PA, todos fictícios).');
  })().catch((e) => { console.error(e.message); process.exitCode = 1; }).finally(() => pool.end());
}
