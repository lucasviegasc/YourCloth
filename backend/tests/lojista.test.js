'use strict';
const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, prepararBanco, fechar, login } = require('./auxiliar');

let loja, outra;
const produtoValido = {
  nome: 'Camiseta Teste', categoria: 'Blusas e Camisetas', preco: 50, estoque: 10,
  tamanhos: ['P', 'M'], cores: ['Azul'], descricao: 'Camiseta usada nos testes automatizados.'
};
before(async () => { await prepararBanco(); loja = await login('contato@marealta.example'); outra = await login('contato@casajambu.example'); });
after(fechar);

describe('painel do lojista: catálogo, estoque, promoções e métricas', () => {
  let criado;
  test('CRUD de produto: criar, editar, excluir', async () => {
    const c = await request(app).post('/api/lojista/produtos').set(loja.auth).send(produtoValido);
    assert.equal(c.status, 201);
    criado = c.body;
    assert.equal(criado.estoque, 10);
    assert.equal(criado.precoPromo, null);

    const e = await request(app).put('/api/lojista/produtos/' + criado.id).set(loja.auth)
      .send({ ...produtoValido, nome: 'Camiseta Editada', estoque: 4, precoPromo: 40 });
    assert.equal(e.status, 200);
    assert.equal(e.body.nome, 'Camiseta Editada');
    assert.equal(e.body.estoque, 4);
    assert.equal(e.body.precoPromo, 40);

    const semPromo = await request(app).put('/api/lojista/produtos/' + criado.id).set(loja.auth).send({ ...produtoValido, precoPromo: null });
    assert.equal(semPromo.body.precoPromo, null);

    assert.equal((await request(app).delete('/api/lojista/produtos/' + criado.id).set(loja.auth)).status, 204);
    assert.equal((await request(app).get('/api/produtos/' + criado.id)).status, 404);
  });

  test('validação: preço, promoção maior que preço, estoque negativo, categoria inexistente', async () => {
    const ruins = [
      { ...produtoValido, preco: 0 },
      { ...produtoValido, precoPromo: 60 },
      { ...produtoValido, estoque: -1 },
      { ...produtoValido, tamanhos: [] },
      { ...produtoValido, nome: 'ab' },
      { ...produtoValido, categoria: 'Inexistente' }
    ];
    for (const corpo of ruins) {
      const r = await request(app).post('/api/lojista/produtos').set(loja.auth).send(corpo);
      assert.equal(r.status, 400, JSON.stringify(corpo));
    }
  });

  test('lojista NÃO edita nem exclui produto de outra loja (isolamento)', async () => {
    const meu = (await request(app).post('/api/lojista/produtos').set(loja.auth).send(produtoValido)).body;
    assert.equal((await request(app).put('/api/lojista/produtos/' + meu.id).set(outra.auth).send(produtoValido)).status, 404);
    assert.equal((await request(app).delete('/api/lojista/produtos/' + meu.id).set(outra.auth).send()).status, 404);
    const lista = (await request(app).get('/api/lojista/produtos').set(outra.auth)).body;
    assert.ok(lista.every((p) => p.id !== meu.id));
  });

  test('promoção com data de término: expirada deixa de valer; encerrar remove', async () => {
    const p = (await request(app).post('/api/lojista/produtos').set(loja.auth).send(produtoValido)).body;
    const passado = new Date(Date.now() + 1500).toISOString();
    const r = await request(app).post('/api/lojista/promocoes').set(loja.auth).send({ produtoId: p.id, precoPromocional: 30, fimEm: passado });
    assert.equal(r.status, 201);
    assert.equal(r.body.precoPromo, 30);
    await new Promise((res) => setTimeout(res, 1800));
    assert.equal((await request(app).get('/api/produtos/' + p.id)).body.precoPromo, null);
    const invalida = await request(app).post('/api/lojista/promocoes').set(loja.auth).send({ produtoId: p.id, precoPromocional: 80 });
    assert.equal(invalida.status, 400);
    const ativa = await request(app).post('/api/lojista/promocoes').set(loja.auth).send({ produtoId: p.id, precoPromocional: 35 });
    const lista = (await request(app).get('/api/lojista/promocoes').set(loja.auth)).body;
    assert.equal(lista.length >= 1, true);
    const id = lista.find((x) => x.produtoId === p.id).id;
    assert.equal((await request(app).delete('/api/lojista/promocoes/' + id).set(loja.auth)).status, 204);
    assert.equal((await request(app).get('/api/produtos/' + ativa.body.id)).body.precoPromo, null);
  });

  test('métricas: vendas, pedidos aceitos, ticket médio, 7 dias e ranking', async () => {
    const r = await request(app).get('/api/lojista/metricas?tz=180').set(loja.auth);
    assert.equal(r.status, 200);
    assert.ok(r.body.vendas > 0);
    assert.equal(r.body.pedidosAceitos, 7); // seed: 1001-1007 aceitos pela loja demo
    assert.ok(Math.abs(r.body.ticketMedio - r.body.vendas / r.body.pedidosAceitos) < 0.001);
    assert.equal(r.body.vendasPorDia.length, 7);
    assert.ok(r.body.maisVendidos.length > 0 && r.body.maisVendidos.length <= 5);
    const soma = r.body.vendasPorDia.reduce((a, d) => a + d.total, 0);
    assert.ok(soma <= r.body.vendas + 0.001);
  });

  test('perfil da loja: atualiza endereço e coordenadas; valida limites', async () => {
    const ok = await request(app).patch('/api/lojista/loja').set(loja.auth)
      .send({ endereco: 'Rua Nova, 500 (fictício)', latitude: -1.05, longitude: -46.77 });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.endereco, 'Rua Nova, 500 (fictício)');
    assert.equal(ok.body.latitude, -1.05);
    assert.equal((await request(app).patch('/api/lojista/loja').set(loja.auth).send({ latitude: 200 })).status, 400);
  });

  test('reset de demonstração restaura os dados (só com ENABLE_DEMO)', async () => {
    await request(app).delete('/api/lojista/produtos/1').set(loja.auth);
    assert.equal((await request(app).get('/api/produtos/1')).status, 404);
    assert.equal((await request(app).post('/api/demo/resetar')).status, 204);
    assert.equal((await request(app).get('/api/produtos/1')).status, 200);
  });
});
