'use strict';
const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pool, prepararBanco, fechar } = require('./auxiliar');

before(prepararBanco);
after(fechar);

describe('banco de dados: integridade e consistência', () => {
  test('restrições do banco barram dados inválidos (defesa em profundidade)', async () => {
    await assert.rejects(pool.query("INSERT INTO estoque (produto_id, quantidade) VALUES (1, -5) ON CONFLICT (produto_id) DO UPDATE SET quantidade = -5"));
    await assert.rejects(pool.query("INSERT INTO avaliacoes (produto_id, autor_nome, nota) VALUES (1, 'x', 9)"));
    await assert.rejects(pool.query("INSERT INTO usuarios (nome, email, senha_hash, papel) VALUES ('Fulano', 'MAIUSCULO@x.com', 'h', 'cliente')"));
    await assert.rejects(pool.query("INSERT INTO usuarios (nome, email, senha_hash, papel) VALUES ('Fulano', 'a@x.com', 'h', 'admin')"));
    await assert.rejects(pool.query("INSERT INTO promocoes (produto_id, preco_promocional) VALUES (1, 10)")); // já há ativa
  });

  test('seed: 6 lojas, 26 produtos, 17 pedidos e totais coerentes (total = subtotal + frete)', async () => {
    const c = (await pool.query(`SELECT (SELECT count(*) FROM estabelecimentos) lojas, (SELECT count(*) FROM produtos) produtos,
      (SELECT count(*) FROM pedidos) pedidos, (SELECT count(*) FROM pedidos WHERE total <> subtotal + frete) incoerentes`)).rows[0];
    assert.deepEqual([c.lojas, c.produtos, c.pedidos, c.incoerentes], [6, 26, 17, 0]);
    const somaItens = (await pool.query(`SELECT count(*) n FROM pedidos p WHERE p.subtotal <>
      (SELECT sum(i.preco * i.quantidade) FROM pedido_itens i WHERE i.pedido_id = p.id)`)).rows[0].n;
    assert.equal(somaItens, 0);
  });

  test('excluir produto preserva o histórico dos pedidos (produto_id vira NULL)', async () => {
    await pool.query('DELETE FROM produtos WHERE id = 1');
    const { rows } = await pool.query("SELECT nome, produto_id FROM pedido_itens WHERE nome = 'Vestido Açaí' LIMIT 1");
    assert.equal(rows[0].produto_id, null);
  });

  test('database/schema.sql é a soma das migrations (não ficou defasado)', () => {
    const raiz = path.resolve(__dirname, '../../database');
    const migrations = fs.readdirSync(path.join(raiz, 'migrations')).filter((f) => f.endsWith('.sql')).sort()
      .map((f) => fs.readFileSync(path.join(raiz, 'migrations', f), 'utf8')).join('\n');
    const schema = fs.readFileSync(path.join(raiz, 'schema.sql'), 'utf8');
    assert.ok(schema.includes(migrations.trim()), 'rode: node database/tools/gerar-schema.js');
  });
});
