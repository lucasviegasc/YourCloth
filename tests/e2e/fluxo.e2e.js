// Teste de ponta a ponta (navegador real): cliente demo compra, loja atende, cliente avalia.
// Pré-requisitos: servidor rodando com ENABLE_DEMO=true e banco com o seed. Veja tests/README.md.
const { chromium } = require('playwright');
const BASE = process.env.BASE_URL || 'http://localhost:3000';
const OUT = (process.env.CAPTURAS_DIR || '.') + '/';
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 430, height: 860 } });
  const erros = [];
  const novaPagina = async () => {
    const p = await ctx.newPage();
    p.on('pageerror', (e) => erros.push('pageerror: ' + e.message));
    p.on('console', (m) => { if (m.type() === 'error') erros.push('console: ' + m.text()); });
    return p;
  };
  const passo = (t) => console.log('•', t);

  const cli = await novaPagina();
  await cli.goto(BASE + '/');
  await cli.waitForSelector('#demoCliente:visible');
  await cli.screenshot({ path: OUT + '01-entrada.png' });
  await cli.click('#demoCliente');
  await cli.waitForURL('**/cliente.html');
  await cli.waitForSelector('#tela-regiao:not([hidden])');
  passo('cliente demo entrou, tela de região');
  await cli.selectOption('#selectRegiao', 'centro');
  await cli.click('#botaoConfirmarRegiao');
  await cli.waitForSelector('#tela-home:not([hidden]) .produto-cartao');
  const recomendados = await cli.$$eval('#listaRecomendados .produto-nome', (e) => e.map((x) => x.textContent));
  passo('home, recomendados: ' + recomendados.join(' | '));
  await cli.screenshot({ path: OUT + '02-home.png' });

  // busca com filtros (servidor)
  await cli.click('.menu-item[data-ir="busca"]');
  await cli.waitForSelector('#tela-busca:not([hidden])');
  await cli.fill('#buscaTexto', 'calça');
  await cli.selectOption('#filtroTamanho', '40');
  await cli.waitForFunction(() => /encontrado/.test(document.querySelector('#contagemBusca').textContent));
  await cli.waitForTimeout(600);
  passo('busca "calça" tam 40: ' + await cli.textContent('#contagemBusca'));
  await cli.screenshot({ path: OUT + '03-busca.png' });

  // abrir Vestido Açaí e adicionar
  await cli.click('.menu-item[data-ir="home"]');
  await cli.waitForSelector('#tela-home:not([hidden]) .produto-cartao');
  await cli.click('#listaRecomendados .produto-cartao:has-text("Vestido Açaí"), #painelAbas .produto-cartao:has-text("Vestido Açaí")');
  await cli.waitForSelector('#tela-produto:not([hidden])');
  await cli.click('#seletorTamanho button[data-tamanho="M"]');
  await cli.click('#seletorCor button[data-cor="Vermelho"]');
  await cli.click('#botaoAdicionar');
  await cli.waitForFunction(() => document.querySelector('#aviso').textContent.includes('Adicionado'));
  passo('adicionou Vestido Açaí; contador=' + await cli.textContent('#contadorCarrinho'));
  await cli.screenshot({ path: OUT + '04-produto.png' });

  await cli.click('.menu-item[data-ir="carrinho"]');
  await cli.waitForSelector('#tela-carrinho:not([hidden]) .item-carrinho');
  passo('carrinho total=' + await cli.textContent('#resumoTotal'));
  // recusa simulada
  await cli.check('#simularRecusa');
  await cli.click('#formPedido button[type=submit]');
  await cli.waitForSelector('#erroPagamento button[data-acao="tentar"]');
  passo('pagamento recusado simulado OK');
  await cli.click('#erroPagamento button[data-acao="tentar"]');
  await cli.click('#formPedido button[type=submit]');
  await cli.waitForSelector('#tela-pedido:not([hidden])');
  const titulo = await cli.textContent('#pedidoTitulo');
  passo('pedido criado: ' + titulo + ' / ' + (await cli.textContent('#pedidoResumo')).replace(/\s+/g, ' ').slice(0, 120));
  await cli.screenshot({ path: OUT + '05-pedido.png' });
  const idPedido = titulo.match(/#(\d+)/)[1];

  // loja demo em outra aba
  const loja = await novaPagina();
  await loja.goto(BASE + '/');
  await loja.click('input[name=tipo][value=loja]');
  await loja.click('#demoLoja');
  await loja.waitForURL('**/loja.html');
  await loja.waitForSelector('#tela-pedidos:not([hidden]) .pedido-loja');
  passo('loja demo: ' + await loja.textContent('#nomeLojaTopo') + ', novos=' + await loja.textContent('#contadorPedidos'));
  await loja.screenshot({ path: OUT + '06-loja-pedidos.png' });
  await loja.click(`[data-confirmar="${idPedido}"]`);
  await loja.click('[data-filtro="andamento"]');
  for (const s of ['preparando', 'saiu', 'entregue']) {
    await loja.waitForSelector(`[data-avancar="${idPedido}"]`);
    await loja.click(`[data-avancar="${idPedido}"]`);
    await loja.waitForTimeout(500);
  }
  passo('loja avançou até entregue');

  // cliente vê e avalia
  await cli.click('.menu-item[data-ir="pedidos"]');
  await cli.click(`[data-pedido="${idPedido}"]`);
  await cli.waitForSelector('#areaAvaliar form');
  await cli.click('#areaAvaliar [data-estrela="5"]');
  await cli.fill('#areaAvaliar textarea', 'Lindo! Teste automatizado.');
  await cli.click('#areaAvaliar button[type=submit]');
  await cli.waitForSelector('#areaAvaliar .selo-verde');
  passo('cliente avaliou: ' + await cli.textContent('#areaAvaliar'));
  await cli.click('.menu-item[data-ir="avisos"]');
  await cli.waitForSelector('#listaAvisos .notificacao');
  passo('avisos: ' + (await cli.$$eval('#listaAvisos .notificacao p:first-child', (e) => e.length)) + ' itens');
  await cli.screenshot({ path: OUT + '07-avisos.png' });

  // loja: catálogo (criar produto em promoção), métricas
  await loja.click('.menu-item[data-ir="catalogo"]');
  await loja.waitForSelector('#listaCatalogo .linha-produto');
  await loja.click('#botaoNovoProduto');
  await loja.waitForSelector('#tela-form:not([hidden])');
  await loja.fill('#pfNome', 'Vestido Teste E2E');
  await loja.fill('#pfPreco', '120');
  await loja.fill('#pfPromo', '90');
  await loja.fill('#pfEstoque', '5');
  await loja.fill('#pfTamanhos', 'p, m');
  await loja.check('#pfCores input[value="Azul"]');
  await loja.fill('#pfDescricao', 'Produto criado pelo teste automatizado.');
  await loja.click('#formProduto button[type=submit]');
  await loja.waitForSelector('#listaCatalogo :text("Vestido Teste E2E")');
  passo('produto criado pela loja');
  await loja.screenshot({ path: OUT + '08-loja-catalogo.png' });
  await loja.click('.menu-item[data-ir="metricas"]');
  await loja.waitForSelector('#resumoMetricas .metrica');
  passo('métricas: ' + (await loja.$$eval('#resumoMetricas .metrica', (e) => e.map((x) => x.innerText.replace(/\n/g, ' ')))).join(' | '));
  await loja.screenshot({ path: OUT + '09-loja-metricas.png' });

  // cliente recebe aviso do produto novo (loja 1 é favorita)
  await cli.click('.menu-item[data-ir="avisos"]');
  await cli.waitForTimeout(500);
  const avisos = await cli.$$eval('#listaAvisos .notificacao', (e) => e.map((x) => x.innerText.replace(/\s+/g, ' ')));
  passo('aviso de promoção presente: ' + avisos.some((a) => a.includes('Vestido Teste E2E')));

  console.log('\nERROS NO NAVEGADOR:', erros.length ? erros : 'nenhum');
  await browser.close();
})().catch((e) => { console.error('FALHOU:', e.message); process.exit(1); });
