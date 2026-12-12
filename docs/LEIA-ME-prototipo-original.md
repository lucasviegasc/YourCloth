# YourCloth — protótipo navegável

Protótipo do aplicativo **YourCloth: Plataforma de Vestuário Baseada em Geolocalização para o Comércio Local** (IFPA – Campus Bragança), feito só com **HTML, CSS e JavaScript puro**. Sem instalar nada, sem servidor, sem internet.

> **SUA MODA, DO SEU JEITO**

---

## 1. Como abrir

1. Descompacte a pasta `yourcloth/`.
2. Dê **duplo clique em `index.html`**. Funciona no Chrome, Edge e Firefox.
3. Toque em **"Entrar como cliente demo"** ou **"Entrar como loja demo"**.

**Dica para a apresentação:** abra o `index.html` em **duas abas** do mesmo navegador — uma como cliente, outra como loja. Quando a loja avança o status de um pedido, a aba do cliente atualiza sozinha.

**Se os dados não ficarem salvos:** alguns navegadores bloqueiam o `localStorage` em arquivos abertos por duplo clique (a página avisa pouco, mas os dados somem ao recarregar). Alternativa, ainda sem instalar nada: abra a pasta em um servidor local simples (por exemplo, a extensão *Live Server* do VS Code) e acesse pelo endereço `http://localhost`. O código não muda.

**GPS:** o navegador pode bloquear a localização ao abrir por `file://`. Por isso existe o **seletor manual de bairro**, que sempre funciona.

---

## 2. Roteiro de demonstração (3 minutos)

| Tempo | O que fazer | O que mostrar |
|---|---|---|
| 0:00 | `index.html` → **Entrar como cliente demo** | Identidade visual da Figura 3 e os atalhos de demonstração |
| 0:20 | Tela de região → **Usar minha localização** (ou escolher "Centro") → **Confirmar** | RF1: só aparecem lojas do bairro |
| 0:45 | Home | RF3 "Para você" e as abas Recentes, Promoções, Favoritos, Categorias (RF8) |
| 1:05 | **Buscar** → filtrar por tamanho, cor e preço | RF4 |
| 1:20 | Abrir **Vestido Açaí** → tamanho M, cor Vermelho → **Adicionar ao carrinho** | Página do produto, avaliações, "Favoritar loja" |
| 1:40 | **Carrinho** → entrega ou retirada → pagamento (marque "simular recusa" e depois "Tentar novamente") → **Confirmar** | RF6 e o fluxo da Figura 1 |
| 2:00 | Segunda aba: `index.html` → **Entrar como loja demo** → **Confirmar** o pedido novo → **Avançar status** | RF5: a loja controla o status |
| 2:25 | Voltar à aba do cliente | Linha do tempo atualizada sem recarregar; depois de "Entregue", **avaliar** (RF7) |
| 2:45 | Loja → **Catálogo** (criar produto em promoção) e **Métricas** | RF2, RF10 e o aviso em **Avisos** do cliente (RF9) |

Ao final, use **Resetar dados de demonstração** (na entrada, em "Conta" ou em "Minha loja") para repetir a demonstração.

---

## 3. Requisitos do artigo × protótipo

### Funcionais

| ID | Requisito (resumo) | Situação | Como foi tratado |
|---|---|---|---|
| RF1 | GPS e só lojas da região | **Implementado** | `navigator.geolocation` escolhe o bairro mais próximo; plano B: seletor manual. Lojas e produtos são filtrados pela região ativa. |
| RF2 | Loja gerencia catálogo | **Implementado** | Painel da loja: criar, editar e excluir produto, preço, promoção e estoque, salvos no `localStorage`. Fotos são emojis (ilustração). |
| RF3 | Recomendação por visualizações e compras | **Implementado (simples)** | Pontua categorias (ver `calcularPontosCategorias`): ver produto = 1 ponto, comprar = 3, cada produto de loja favorita = 1. A home ordena por essa pontuação. |
| RF4 | Busca com filtros | **Implementado** | Texto, categoria, tamanho, cor, faixa de preço e avaliação mínima. |
| RF5 | Pedidos e status | **Implementado** | Aguardando → confirmado → preparando → saiu para entrega → entregue (ou recusado). A loja avança; o cliente vê a linha do tempo. |
| RF6 | Entrega ou retirada | **Implementado** | Escolha no carrinho; taxa de entrega fictícia fixa por loja. |
| RF7 | Avaliações com comentário e foto | **Implementado** | Nota e comentário reais; a foto é simulada (caixa "anexar foto de exemplo"). |
| RF8 | Abas | **Implementado** | Recentes, Promoções, Favoritos e Categorias. |
| RF9 | Notificações sobre lojas favoritas | **Simulado** | Central de Avisos dentro do app (loja favorita com produto novo ou promoção; mudanças de status). Não há push de verdade. |
| RF10 | Dashboard da loja | **Implementado** | Vendas, pedidos aceitos, ticket médio, mais vendidos, avaliação média e conversão (pedidos ÷ visualizações), calculados dos pedidos; gráfico de 7 dias em HTML/CSS. |

### Não funcionais

| ID | Requisito (resumo) | Situação | Como foi tratado |
|---|---|---|---|
| RNF1 | iOS 12+ e Android 8+ | Fora do escopo | É uma página web, não um app nativo; o layout é mobile-first. |
| RNF2 | Responsivo e acessível (WCAG 2.1 AA) | **Implementado (nível básico)** | Contrastes conferidos por cálculo, rótulos em todos os campos, foco visível, `alt`/`aria-label`, navegação por teclado, link "pular para o conteúdo". Não é uma auditoria completa. |
| RNF3 | Resposta em até 2 s | **Implementado (no protótipo)** | Tudo roda local e responde na hora. Latência de rede real não foi testada. |
| RNF4 | 50 mil usuários simultâneos | Fora do escopo | Exige servidor e infraestrutura. |
| RNF5 | Criptografia (TLS 1.3) | Fora do escopo | Nada trafega pela rede; os dados ficam só no navegador. |
| RNF6 | Disponibilidade de 99,5% | Fora do escopo | Exige hospedagem e monitoramento. |
| RNF7 | Menos de 120 MB | **Implementado** | A pasta inteira tem cerca de 150 KB. |
| RNF8 | LGPD e GDPR | **Simulado** | Só dados fictícios; CPF, telefone, nascimento e senha são validados e descartados (nunca gravados). A conformidade real exige processo e backend. |
| RNF9 | Cartão, PIX e boleto | **Simulado** | Tela de escolha sem processar nada; há uma opção "simular pagamento recusado" para mostrar o ramo "tentar novamente" da Figura 1. |
| RNF10 | Arquitetura escalável | Fora do escopo | O código separa dados, utilitários e telas, o que facilita trocar o `localStorage` por uma API. |

---

## 4. O que é real × simulado × fora do escopo

- **Real (funciona de verdade no navegador):** filtro por região, catálogo (CRUD), busca com filtros, carrinho, pedidos e status, avaliações, recomendação por pontos, métricas calculadas, persistência no `localStorage`, validação de formulários.
- **Simulado (aparece na tela com dados fictícios):** GPS aproximado (coordenadas dos bairros são inventadas), pagamento, "Continuar com Google", notificações (sem push), fotos (emojis), login (não há verificação de senha), lojas, pessoas, CNPJs e endereços.
- **Fora do escopo (exige servidor/infra):** app nativo iOS/Android, 50 mil usuários, TLS/criptografia de verdade, alta disponibilidade, cobrança real, tempo real entre dispositivos diferentes, upload de fotos e vídeos.

---

## 5. Suposições (o artigo não define)

1. **Categorias** de roupa: Blusas e Camisetas, Vestidos, Calças, Shorts e Saias, Casacos, Calçados, Acessórios, Infantil.
2. **Regiões:** Centro, Riozinho, Aldeia e Taíra (Bragança–PA). As coordenadas são aproximadas, só para o GPS escolher o bairro.
3. **Status extra "Aguardando a loja":** o artigo lista confirmado → preparando → saiu para entrega → entregue, mas também diz que a loja "pode confirmar ou recusar". Por isso o pedido nasce "aguardando" e há também "recusado" (as peças voltam ao estoque).
4. **Retirada na loja:** "saiu para entrega" aparece como "Pronto para retirada" e "entregue" como "Retirado".
5. **Um pedido por loja:** se o carrinho tem itens de lojas diferentes, são criados pedidos separados (cada loja entrega o seu).
6. **Avaliação é por produto** (a nota da loja é a média dos produtos).
7. **Venda** = pedido já aceito pela loja (confirmado em diante). **Conversão** = pedidos aceitos ÷ visualizações dos produtos da loja.
8. **Um navegador = um "mundo":** cliente e loja usam o mesmo `localStorage`. Os avisos e favoritos são de um único cliente por navegador; os pedidos são filtrados pelo e-mail do cliente.
9. **Login sem servidor:** conta de cliente é só de faz de conta (nome e e-mail ficam na sessão); a loja é encontrada pelo e-mail comercial.
10. **Campos extras:** o cadastro da loja pede também "Bairro/região" (o artigo diz que a loja confirma a localização, mas a Figura 3 não mostra esse campo).

---

## 6. Apps de referência e o que foi aproveitado

| App | Ideia aproveitada | Onde aparece |
|---|---|---|
| StreetHub (Londres) | Lojas e produtos próximos; retirar na loja ou receber em casa | Home filtrada por região; escolha entrega/retirada no **Carrinho** |
| ShopNear.me (São Francisco) | Painel simples do lojista para mexer no estoque; retirada ou envio | **Catálogo** da loja (campo de estoque); **Carrinho** |
| Threadress | Estoque da loja em tempo real e retirada rápida | Aviso "restam só X unidades" na **página do produto**; baixa de estoque ao pedir |
| walkby | Ser avisado quando algo de interesse aparece nas lojas | **Avisos**: loja favorita com produto novo ou promoção |
| Thristo (Índia) | Moda hiperlocal, com acompanhamento do pedido e notificações | **Linha do tempo** do pedido e **Avisos** |
| OneTwo (Brasil) | Ofertas de lojas de rua, conferir tamanho disponível e reservar | **Busca** por tamanho; seletor de tamanho na **página do produto** |
| Guiato (Brasil) | Ofertas de lojas próximas com horário e endereço | **Ficha da loja** (endereço, horário, telefone) |
| Shein "Lojas de Moda", Mercado Livre, Shopee | Página de loja, avaliações e filtros; o problema de visibilidade do pequeno lojista que o artigo aponta | **Ficha da loja**, **avaliações** e filtros da **Busca** |

Nenhuma marca, logo ou texto desses apps foi copiado.

---

## 7. Estrutura de arquivos

```
yourcloth/
├── index.html          entrada: escolha cliente/loja, cadastro, entrar, atalhos demo
├── cliente.html        app do cliente (várias "telas" trocadas por JavaScript)
├── loja.html           painel da loja
├── css/estilo.css      estilos, com variáveis CSS para as cores
├── js/util.js          funções compartilhadas (localStorage, preço, data, sessão, avisos)
├── js/dados.js         dados fictícios (lojas, produtos, avaliações, pedidos)
├── js/app-login.js     lógica da entrada (validação, sessão, atalhos, reset)
├── js/app-cliente.js   lógica do cliente
├── js/app-loja.js      lógica da loja
└── LEIA-ME.md          este arquivo
```

Escolhi **uma página por perfil** (cliente e loja), com telas trocadas por JavaScript, em vez de um arquivo por tela: o carrinho e a navegação não precisam recarregar a página. Os arquivos continuam separados por responsabilidade. Acrescentei `js/app-login.js` ao que o roteiro previa, para a entrada não ficar misturada ao `util.js`.

**Ordem dos scripts** em cada página: `util.js` → `dados.js` → `app-*.js` (os `app-*` usam funções dos dois primeiros).

---

## 8. Cinco ideias de evolução

1. **Backend com API:** trocar `lerDado`/`salvarDado` por chamadas `fetch` a um servidor (o resto do código quase não muda, pois todo acesso a dados passa por essas duas funções).
2. **Mapa real:** mostrar as lojas num mapa e calcular distâncias de verdade, em vez de bairros fixos.
3. **Notificações push** com Service Worker, e transformar o protótipo em PWA instalável (funciona offline).
4. **Pagamento real** por gateway (por exemplo Mercado Pago), com PIX por QR Code.
5. **Upload de fotos e vídeos** do catálogo, e recomendação mais inteligente (aprendendo com o histórico de todos os clientes, como o artigo propõe).

---

## 9. Glossário de conceitos de JavaScript/DOM usados

| Conceito | O que é | Exemplo do próprio código |
|---|---|---|
| **DOM** | A página vista como uma árvore de elementos que o JavaScript pode ler e mudar. | `document.querySelector("#tituloHome").textContent = "Olá, Ana!";` (`app-cliente.js`) |
| **querySelector / querySelectorAll** | Acha um (ou todos) os elementos usando um seletor de CSS. | `document.querySelectorAll(".menu-item").forEach(...)` |
| **addEventListener** | "Quando X acontecer, rode esta função." | `document.querySelector("#botaoGps").addEventListener("click", usarGps);` |
| **Delegação de eventos e `closest()`** | Um único ouvinte na área principal descobre qual botão foi clicado, inclusive os criados depois. | `evento.target.closest("[data-produto]")` (`app-cliente.js`, evento de clique) |
| **`preventDefault()`** | Impede o comportamento padrão do navegador (por exemplo, recarregar a página ao enviar um formulário). | `formCadastro.addEventListener("submit", function (evento) { evento.preventDefault(); ... })` |
| **`innerHTML` e template literal** | Troca o conteúdo HTML de um elemento; o acento grave (`` ` ``) permite texto em várias linhas com `${variável}`. | `` `<strong>${escaparHtml(p.nome)}</strong>` `` (e `escaparHtml` evita que texto digitado vire HTML) |
| **localStorage** | Memória do navegador que guarda texto e sobrevive ao recarregar a página. | `localStorage.setItem(PREFIXO + chave, JSON.stringify(valor));` (`util.js`) |
| **JSON.stringify / JSON.parse** | Converte objetos e listas em texto (para guardar) e de volta. | `JSON.parse(localStorage.getItem(PREFIXO + chave))` (`util.js`, `lerDado`) |
| **`filter` / `map` / `forEach`** | Percorrem listas: filtrar, transformar e repetir para cada item. | `lerDado("lojas", []).filter(function (loja) { return loja.regiao === regiaoAtiva; })` |
| **Atributos `data-*` e `dataset`** | Guardam informações no HTML (como o id de um produto) para o JavaScript ler. | `<button data-produto="3">` → `el.dataset.produto` |
| **`navigator.geolocation`** | Pede ao navegador a posição do aparelho (com permissão do usuário). | `navigator.geolocation.getCurrentPosition(sucesso, erro, opcoes)` (`usarGps`) |

---

## 10. Privacidade

Nenhum dado sai do computador: não há chamadas de rede, nem fontes ou bibliotecas externas. Nomes, CNPJs, endereços e telefones são inventados. CPF, telefone, data de nascimento e senha digitados no cadastro são só conferidos e descartados. Use sempre dados fictícios.
