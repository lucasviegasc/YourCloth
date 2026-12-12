'use strict';
// Aplica as migrations de database/migrations em ordem e registra as já aplicadas.
// Uso: npm run db:migrate            (aplica as pendentes)
//      npm run db:migrate -- --reset (APAGA tudo e recria; só fora de produção)
const fs = require('node:fs');
const path = require('node:path');

const PASTA = path.resolve(__dirname, '../../../database/migrations');

async function resetar(pool) {
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
}

async function migrar(pool) {
  await pool.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    nome TEXT PRIMARY KEY, aplicada_em TIMESTAMPTZ NOT NULL DEFAULT now())`);
  const aplicadas = new Set((await pool.query('SELECT nome FROM schema_migrations')).rows.map((r) => r.nome));
  const arquivos = fs.readdirSync(PASTA).filter((f) => f.endsWith('.sql')).sort();
  const novas = [];
  for (const arquivo of arquivos) {
    if (aplicadas.has(arquivo)) continue;
    const sql = fs.readFileSync(path.join(PASTA, arquivo), 'utf8');
    const cliente = await pool.connect();
    try {
      await cliente.query('BEGIN');
      await cliente.query(sql);
      await cliente.query('INSERT INTO schema_migrations (nome) VALUES ($1)', [arquivo]);
      await cliente.query('COMMIT');
      novas.push(arquivo);
    } catch (erro) {
      await cliente.query('ROLLBACK');
      throw new Error(`Falha na migration ${arquivo}: ${erro.message}`);
    } finally {
      cliente.release();
    }
  }
  return novas;
}

module.exports = { migrar, resetar, PASTA };

if (require.main === module) {
  const env = require('./env');
  const { pool } = require('./db');
  (async () => {
    if (process.argv.includes('--reset')) {
      if (env.producao) throw new Error('--reset é proibido em produção.');
      await resetar(pool);
      console.log('Schema apagado e recriado.');
    }
    const novas = await migrar(pool);
    console.log(novas.length ? 'Migrations aplicadas: ' + novas.join(', ') : 'Nada a aplicar: banco já está atualizado.');
  })().catch((e) => { console.error(e.message); process.exitCode = 1; }).finally(() => pool.end());
}
