'use strict';
const express = require('express');
const path = require('node:path');
const fs = require('node:fs');
const swaggerUi = require('swagger-ui-express');
const env = require('./config/env');
const { cabecalhos, politicaCors, limiteGeral } = require('./middlewares/seguranca');
const { naoEncontrado, tratarErros } = require('./middlewares/erros');
const rotas = require('./routes');
const especificacao = require('./docs/openapi');

// Monta o app Express (separado do server.js para os testes importarem sem abrir porta).
function criarApp({ limitar = true } = {}) {
  const app = express();
  app.disable('x-powered-by');
  // Atrás de proxy (Render, Railway, Nginx...) o IP real vem em X-Forwarded-For.
  if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY);

  app.use(cabecalhos);
  app.use(politicaCors);
  app.use(express.json({ limit: '50kb' }));

  // Log simples SEM query string (ela pode carregar coordenadas do usuário).
  if (process.env.NODE_ENV !== 'test') {
    app.use((req, res, next) => {
      const inicio = Date.now();
      res.on('finish', () => console.log(`${req.method} ${req.path} ${res.statusCode} ${Date.now() - inicio}ms`));
      next();
    });
  }

  if (limitar) app.use('/api', limiteGeral);
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(especificacao, { customSiteTitle: 'YourCloth API' }));
  app.get('/api/openapi.json', (req, res) => res.json(especificacao));
  app.use('/api', rotas);
  app.use('/api', naoEncontrado);

  // O mesmo servidor entrega o front-end original (pasta frontend/), sem alterar caminhos.
  if (fs.existsSync(env.frontendDir)) {
    app.use(express.static(env.frontendDir, { index: 'index.html', extensions: ['html'] }));
  }
  app.use(naoEncontrado);
  app.use(tratarErros);
  return app;
}

module.exports = { criarApp };
