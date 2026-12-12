'use strict';
// Formatos de exibição que o front-end espera (o banco guarda só dígitos).
function telefone(d) {
  if (!d) return '';
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return d;
}
function cnpj(d) {
  if (!d || d.length !== 14) return d || '';
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
}
module.exports = { telefone, cnpj };
