'use strict';
const env = require('./config/env');
const { pool } = require('./config/db');
const { criarApp } = require('./app');

const app = criarApp();
const servidor = app.listen(env.porta, () => {
  console.log(`YourCloth rodando em http://localhost:${env.porta}  (docs: /api/docs)`);
  if (env.habilitarDemo) console.log('ATENÇÃO: ENABLE_DEMO=true (contas fictícias e reset habilitados). Não use assim em produção.');
});

function encerrar() {
  servidor.close(() => pool.end().then(() => process.exit(0)));
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on('SIGTERM', encerrar);
process.on('SIGINT', encerrar);
