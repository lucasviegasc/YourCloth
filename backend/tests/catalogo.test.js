'use strict';
const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, prepararBanco, fechar } = require('./auxiliar');

before(prepararBanco);
after(fechar);

describe('catálogo, filtros e geolocalização (rotas públicas)', () => {
  test('saúde da API e do banco', async () => {
    const r = await request(app).get('/api/saude');
    assert.equal(r.status, 200);
  });

  test('só aparecem produtos da região pedida (RF1)', async () => {
    const r = await request(app).get('/api/produtos?regiao=taira');
    assert.equal(r.status, 200);
    assert.ok(r.body.length > 0);
    const lojas = await request(app).get('/api/lojas?regiao=taira');
    const ids = lojas.body.map((l) => l.id);
    assert.ok(r.body.every((p) => ids.includes(p.lojaId)));
  });

  test('filtros: tamanho, cor, preço e promoção', async () => {
    const tam = await request(app).get('/api/produtos?regiao=centro&tamanho=40');
    assert.ok(tam.body.every((p) => p.tamanhos.includes('40')));
    const cor = await request(app).get('/api/produtos?cor=Verde');
    assert.ok(cor.body.length > 0 && cor.body.every((p) => p.cores.includes('Verde')));
    const preco = await request(app).get('/api/produtos?precoMin=100&precoMax=150');
    assert.ok(preco.body.every((p) => (p.precoPromo ?? p.preco) >= 100 && (p.precoPromo ?? p.preco) <= 150));
    const promo = await request(app).get('/api/produtos?promocao=true');
    assert.ok(promo.body.length > 0 && promo.body.every((p) => p.precoPromo !== null));
  });

  test('busca por texto não aceita injeção de SQL nem trata % como curinga', async () => {
    const injecao = await request(app).get("/api/produtos?q=" + encodeURIComponent("'; DROP TABLE produtos; --"));
    assert.equal(injecao.status, 200);
    assert.equal(injecao.body.length, 0);
    const curinga = await request(app).get('/api/produtos?q=' + encodeURIComponent('%'));
    assert.equal(curinga.body.length, 0);
    const depois = await request(app).get('/api/produtos');
    assert.equal(depois.body.length, 26); // a tabela continua lá
  });

  test('nota mínima e ordenação por preço', async () => {
    const nota = await request(app).get('/api/produtos?notaMin=5');
    assert.ok(nota.body.length > 0 && nota.body.every((p) => p.media >= 5));
    const ord = await request(app).get('/api/produtos?ordem=preco_asc');
    const precos = ord.body.map((p) => p.precoPromo ?? p.preco);
    assert.deepEqual(precos, [...precos].sort((a, b) => a - b));
  });

  test('parâmetros inválidos => 400', async () => {
    assert.equal((await request(app).get('/api/produtos?limite=9999')).status, 400);
    assert.equal((await request(app).get('/api/lojas/abc')).status, 400);
    assert.equal((await request(app).get('/api/lojas/proximas?lat=999&lon=0')).status, 400);
  });

  test('lojas próximas: ordenadas por distância e respeitando o raio', async () => {
    const r = await request(app).get('/api/lojas/proximas?lat=-1.0536&lon=-46.7656&raioKm=3');
    assert.equal(r.status, 200);
    assert.ok(r.body.length >= 2);
    const d = r.body.map((l) => l.distanciaKm);
    assert.deepEqual(d, [...d].sort((a, b) => a - b));
    assert.ok(d.every((x) => x <= 3));
    const longe = await request(app).get('/api/lojas/proximas?lat=-23.55&lon=-46.63&raioKm=10'); // São Paulo
    assert.equal(longe.body.length, 0);
  });

  test('loja pública NÃO expõe CNPJ nem e-mail comercial', async () => {
    const r = await request(app).get('/api/lojas/1');
    assert.equal(r.status, 200);
    assert.equal(r.body.cnpj, undefined);
    assert.equal(r.body.email, undefined);
  });

  test('produto inexistente => 404; avaliações listadas', async () => {
    assert.equal((await request(app).get('/api/produtos/99999')).status, 404);
    const av = await request(app).get('/api/produtos/1/avaliacoes');
    assert.equal(av.body.length, 2);
  });
});
