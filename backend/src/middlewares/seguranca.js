'use strict';
const helmet = require('helmet');
const cors = require('cors');
const { rateLimit } = require('express-rate-limit');
const env = require('../config/env');

// Cabeçalhos de segurança. O front usa estilos inline (style="..."), então
// 'unsafe-inline' só vale para estilos; scripts continuam restritos à mesma origem.
const cabecalhos = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:'],
      connectSrc: ["'self'", ...env.corsOrigens],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      upgradeInsecureRequests: env.producao ? [] : null
    }
  },
  // Permite abrir o Swagger UI na mesma origem sem relaxar o resto.
  crossOriginEmbedderPolicy: false
});

// CORS só é necessário se o front for hospedado em outro domínio.
const politicaCors = cors({
  origin: env.corsOrigens.length ? env.corsOrigens : false,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
});

const limitar = (janelaMin, maximo, mensagem) => rateLimit({
  windowMs: janelaMin * 60 * 1000,
  limit: maximo,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { erro: mensagem }
});

module.exports = {
  cabecalhos,
  politicaCors,
  limiteAuth: limitar(15, 30, 'Muitas tentativas. Aguarde alguns minutos e tente de novo.'),
  limiteGeral: limitar(1, 300, 'Muitas requisições. Aguarde um instante.')
};
