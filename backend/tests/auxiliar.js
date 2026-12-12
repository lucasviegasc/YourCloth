'use strict';
// Preparação comum dos testes: usa um banco SEPARADO (DATABASE_URL_TEST) para nunca apagar dados de desenvolvimento.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.DATABASE_URL_TEST || 'postgres://yourcloth:yourcloth@localhost:5432/yourcloth_test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'chave-de-teste-com-mais-de-trinta-e-dois-caracteres';
process.env.ENABLE_DEMO = 'true';
process.env.BCRYPT_ROUNDS = '4';

const request = require('supertest');
const { pool } = require('../src/config/db');
const { migrar, resetar } = require('../src/config/migrar');
const { semear } = require('../src/config/semear');
const { criarApp } = require('../src/app');

const app = criarApp({ limitar: false });

async function prepararBanco() {
  await resetar(pool);
  await migrar(pool);
  await semear(pool);
}
async function fechar() { await pool.end(); }

// Entra com as contas de demonstração e devolve um agente já autenticado.
async function login(email, senha = 'demo1234') {
  const r = await request(app).post('/api/auth/login').send({ email, senha });
  if (r.status !== 200) throw new Error('login falhou: ' + JSON.stringify(r.body));
  return { token: r.body.token, usuario: r.body.usuario, auth: { Authorization: 'Bearer ' + r.body.token } };
}

module.exports = { app, request, pool, prepararBanco, fechar, login };
