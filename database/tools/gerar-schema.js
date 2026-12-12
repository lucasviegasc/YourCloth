'use strict';
// Junta todas as migrations em database/schema.sql (visão única do esquema atual).
// Uso: node database/tools/gerar-schema.js
const fs = require('node:fs');
const path = require('node:path');
const raiz = path.resolve(__dirname, '..');
const dir = path.join(raiz, 'migrations');
const corpo = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()
  .map((f) => fs.readFileSync(path.join(dir, f), 'utf8').trim()).join('\n\n');
const cabecalho = `-- =====================================================================
-- YourCloth — esquema completo do banco (GERADO a partir de database/migrations/)
-- Não edite à mão: crie uma nova migration e rode  node database/tools/gerar-schema.js
-- Para criar o banco do zero:  psql -d yourcloth -f database/schema.sql
-- =====================================================================

`;
fs.writeFileSync(path.join(raiz, 'schema.sql'), cabecalho + corpo + '\n');
console.log('database/schema.sql atualizado.');
