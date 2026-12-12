'use strict';
// Usado pelo Docker antes de subir a API: aplica as migrations e, se pedido
// (SEMEAR_SE_VAZIO=true) e o banco estiver vazio, carrega os dados de demonstração.
const env = require('./env');
const { pool } = require('./db');
const { migrar } = require('./migrar');
const { semear } = require('./semear');

(async () => {
  // O Postgres pode demorar alguns segundos para aceitar conexões.
  for (let tentativa = 1; ; tentativa++) {
    try { await pool.query('SELECT 1'); break; }
    catch (erro) {
      if (tentativa >= 20) throw erro;
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
  const novas = await migrar(pool);
  if (novas.length) console.log('Migrations aplicadas:', novas.join(', '));

  const semearSeVazio = ['1', 'true', 'sim'].includes(String(process.env.SEMEAR_SE_VAZIO || '').toLowerCase());
  if (semearSeVazio) {
    if (env.producao && process.env.PERMITIR_SEED_EM_PRODUCAO !== 'sim') {
      console.log('SEMEAR_SE_VAZIO ignorado em produção (contas fictícias com senha conhecida).');
    } else if ((await pool.query('SELECT count(*)::int AS n FROM usuarios')).rows[0].n === 0) {
      await semear(pool);
      console.log('Banco vazio: dados de demonstração carregados.');
    }
  }
})().catch((e) => { console.error('Falha ao preparar o banco:', e.message); process.exitCode = 1; })
  .finally(() => pool.end());
