# Alterações no front-end original

Regra do projeto: **o site já existe; não foi criado outro**. O protótipo original está preservado byte a byte no
primeiro commit do Git (`chore: importa o protótipo original...`). Mesmo layout, cores, fontes, imagens e telas.
Nenhum framework foi adicionado. Abaixo, tudo o que mudou e por quê.

## Arquivos originais modificados
| Arquivo | O que mudou | Justificativa |
|---|---|---|
| `js/util.js` | `lerDado` lê do cache do servidor para as chaves que viraram dados do banco; `salvarDado` deixou de gravar essas chaves; removidos `iniciarDados` e `adicionarNotificacao`; `resetarDados` chama a API; `mediaProduto` usa a mídia do produto | Os dados não vivem mais no `localStorage`. As funções de desenho continuam as mesmas |
| `js/dados.js` | Reduzido às constantes de interface (frete padrão, regiões, categorias, emojis, cores). Dados fictícios saíram | Foram movidos para `database/seed.sql` |
| `js/app-login.js` | Login e cadastro chamam a API; erros do servidor aparecem nos campos; botões de demo usam `/auth/demo`; seção demo some se o servidor não habilitar; senha mínima 8 | Autenticação real |
| `js/app-cliente.js` | Carrega dados antes de desenhar cada tela; busca/filtros no servidor (com *debounce*); carrinho, favoritos, pedido, avaliação e avisos via API; *polling* de 10 s no lugar do evento `storage` | Persistência e integração. Visual das telas inalterado |
| `js/app-loja.js` | Painel lê/grava pela API; métricas calculadas no servidor; erros por campo no formulário de produto; *polling* | Idem |
| `index.html`, `cliente.html`, `loja.html` | Novas tags `<script>` (`config.js`, `api.js`) | Carregar a camada de API |
| `index.html` | Texto da nota de privacidade e dica de login reescritos; placeholders "mín. 8 caracteres" | Os textos antigos descreviam dados salvos só no navegador |
| `cliente.html` | Nota dos avisos: "ainda não há notificação push no celular" | Evitar prometer o que não existe |
| `css/estilo.css` | Acrescentada uma regra (`#carregando`) para o indicador de carregamento, com as variáveis de cor existentes | Feedback durante chamadas de rede |

## Arquivos novos no front-end
- `js/config.js` — endereço da API (`window.YOURCLOTH_API_URL`; vazio = mesma origem).
- `js/api.js` — cliente `fetch` (token, tratamento de 401, indicador "Carregando...").

## Arquivo movido
- `LEIA-ME.md` do protótipo → `docs/LEIA-ME-prototipo-original.md` (a raiz agora tem o README do projeto).

## Mudanças de comportamento visíveis (honestidade)
1. **Senha mínima de 8 caracteres** (antes 6) — alinhado ao servidor.
2. **Não funciona mais por duplo clique** (`file://`): é preciso abrir pelo servidor.
3. **Dados de demonstração** vêm do banco; a seção demo só aparece com `ENABLE_DEMO=true`.
4. **CPF e data de nascimento** continuam sendo validados na tela, mas **não são enviados nem guardados** (minimização LGPD).
5. A sincronização entre abas leva até 10 s (antes era imediata pelo `storage`).
6. A ordem de alguns produtos na Home pode diferir do protótipo porque a pontuação de recomendação agora vem do servidor.

## Verificação
Comparação visual (original × integrado, 430×860): diferença de pixels 4,98% (entrada) e 3,40% (início), concentrada em
conteúdo (ordem/dados dos produtos, texto da nota de privacidade); cabeçalho, cores e layout idênticos. Script em
`tests/e2e/comparar-visual.js`. Foi uma inspeção por amostra (2 telas comparadas por diferença; as demais vistas nas capturas), não uma auditoria exaustiva.
