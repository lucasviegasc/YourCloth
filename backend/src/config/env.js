'use strict';
// Lê e valida as variáveis de ambiente. Nenhum segredo fica no código.
const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env'), quiet: true });

const producao = process.env.NODE_ENV === 'production';

function texto(nome, padrao) {
  const valor = process.env[nome];
  return valor === undefined || valor === '' ? padrao : valor;
}
function booleano(nome, padrao) {
  const valor = texto(nome, String(padrao)).toLowerCase();
  return ['1', 'true', 'sim', 'yes'].includes(valor);
}

const env = {
  producao,
  porta: Number(texto('PORT', '3000')),
  databaseUrl: texto('DATABASE_URL', 'postgres://yourcloth:yourcloth@localhost:5432/yourcloth'),
  jwtSecret: texto('JWT_SECRET', producao ? '' : 'segredo-somente-para-desenvolvimento-troque-em-producao'),
  jwtExpiraEm: texto('JWT_EXPIRES_IN', '8h'),
  // Lista separada por vírgulas. Vazio = só mesma origem (front servido pelo próprio Express).
  corsOrigens: texto('CORS_ORIGIN', '').split(',').map((s) => s.trim()).filter(Boolean),
  habilitarDemo: booleano('ENABLE_DEMO', false),
  freteEntrega: Number(texto('FRETE_ENTREGA', '8')),
  frontendDir: path.resolve(__dirname, '../../../', texto('FRONTEND_DIR', 'frontend')),
  bcryptRounds: Number(texto('BCRYPT_ROUNDS', '10')),
  senhaDemo: 'demo1234' // só vale para as contas fictícias do seed
};

if (!env.jwtSecret || env.jwtSecret.length < 32) {
  throw new Error('JWT_SECRET ausente ou curto demais: defina uma chave aleatória de 32+ caracteres no .env');
}
if (producao && env.jwtSecret.startsWith('segredo-somente')) {
  throw new Error('Troque o JWT_SECRET de desenvolvimento antes de rodar em produção.');
}

module.exports = env;
