// Compara capturas do protótipo original (URL_ANTES) com o site integrado (URL_DEPOIS).
// URL_ANTES: sirva a pasta do zip original (ex.: python3 -m http.server 8001).
const { chromium } = require('playwright');
const { PNG } = require('pngjs'); const pixelmatch = require('pixelmatch'); const fs = require('fs');
async function capturar(base, nome) {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 430, height: 860 } });
  const p = await ctx.newPage();
  await p.goto(base + '/index.html'); await p.waitForTimeout(800);
  await p.addStyleTag({ content: '*{caret-color:transparent!important}' });
  await p.screenshot({ path: `cmp-${nome}-login.png` });
  await p.click('#demoCliente'); await p.waitForURL('**/cliente.html'); await p.waitForSelector('#tela-regiao:not([hidden])');
  await p.selectOption('#selectRegiao', 'centro'); await p.click('#botaoConfirmarRegiao');
  await p.waitForSelector('#tela-home:not([hidden]) .produto-cartao'); await p.waitForTimeout(3200); // espera o aviso sumir
  await p.screenshot({ path: `cmp-${nome}-home.png` });
  await b.close();
}
function dif(a, b) {
  const A = PNG.sync.read(fs.readFileSync(a)), B = PNG.sync.read(fs.readFileSync(b));
  const d = new PNG({ width: A.width, height: A.height });
  const n = pixelmatch(A.data, B.data, d.data, A.width, A.height, { threshold: 0.1 });
  fs.writeFileSync(b.replace('.png', '-dif.png'), PNG.sync.write(d));
  return (100 * n / (A.width * A.height)).toFixed(2) + '% dos pixels diferentes';
}
(async () => {
  await capturar(process.env.URL_ANTES, 'antes'); await capturar(process.env.URL_DEPOIS, 'depois');
  console.log('login:', dif('cmp-antes-login.png', 'cmp-depois-login.png'));
  console.log('home :', dif('cmp-antes-home.png', 'cmp-depois-home.png'));
})();
