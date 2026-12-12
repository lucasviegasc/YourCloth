# Publicação

> **Status: nada abaixo foi executado.** O ambiente de desenvolvimento não tinha daemon Docker nem acesso a hospedagem.
> O passo a passo é um roteiro; ajuste conforme a plataforma.

**GitHub Pages não serve** para este projeto: só hospeda arquivos estáticos e aqui há servidor Node.js e PostgreSQL.
O GitHub guarda o código; a hospedagem executa o servidor.

## 1. GitHub
```bash
git remote add origin https://github.com/<usuario>/YourCloth.git   # repositório criado por você
git push -u origin main
```
Confirme que `.env` **não** subiu (`git ls-files | grep .env` deve listar só `.env.example`). Não altere a visibilidade sem decisão da equipe.
O workflow `.github/workflows/ci.yml` roda os testes a cada push (ainda não foi executado no GitHub).

## 2. Hospedagem com Docker (ex.: Render, Railway, Fly.io)
1. Crie um PostgreSQL gerenciado e copie a `DATABASE_URL`.
2. Crie um serviço web a partir do `Dockerfile` do repositório.
3. Variáveis de ambiente:

| Variável | Valor |
|---|---|
| `NODE_ENV` | `production` |
| `DATABASE_URL` | do banco gerenciado |
| `DATABASE_SSL` | `true` se o provedor exigir |
| `JWT_SECRET` | aleatório, 32+ caracteres (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`) |
| `TRUST_PROXY` | `1` |
| `ENABLE_DEMO` | `true` só para a apresentação acadêmica; depois `false` |
| `SEMEAR_SE_VAZIO` + `PERMITIR_SEED_EM_PRODUCAO` | `true` e `sim` — só se quiser carregar os dados fictícios (contas com senha `demo1234`) na primeira subida de uma demonstração; sem a segunda variável o seed é ignorado em produção |

4. O contêiner executa as migrations ao iniciar (`config/preparar.js`). Em produção o seed é ignorado, a menos que `PERMITIR_SEED_EM_PRODUCAO=sim` e o banco esteja vazio.
5. Teste `GET /api/saude` e abra a raiz do domínio.

## 3. Front-end em outro domínio (opcional)
Hospede `frontend/` em qualquer serviço estático, edite `frontend/js/config.js` com a URL da API e defina `CORS_ORIGIN` na API.
