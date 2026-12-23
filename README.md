# 🧱 Smarttex — Template Técnico Oficial

Este repositório representa o **template base oficial da Smarttex** para desenvolvimento de:

- Landing pages (frontend only)
- Sistemas web sob demanda
- Aplicações fullstack
- Plataformas SaaS multi-tenant

O objetivo deste template é garantir:

- Padronização estrutural
- Rapidez na inicialização de projetos
- Redução de débito técnico
- Escalabilidade futura
- Independência tecnológica

---

# 🚀 Stack Tecnológica Oficial

## Frontend

- React
- Vite 8
- Tailwind CSS (via `@tailwindcss/vite`)
- JavaScript (sem TypeScript)
- Fetch API
- Estrutura modular por pastas

## Backend

- Node.js
- Express
- CORS
- Dotenv
- Nodemon (dev)
- Nanoid (geração de IDs)

## Banco de Dados

- PostgreSQL (desenvolvimento local)
- Produção: banco remoto definido por ambiente

---

# 📁 Estrutura do Projeto (Monorepo)

template/
│
├── front/
│ ├── vite.config.js
│ ├── package.json
│ ├── index.html
│ └── src/
│ ├── assets/
│ ├── components/
│ ├── pages/
│ ├── layouts/
│ ├── hooks/
│ ├── services/
│ ├── utils/
│ ├── styles/
│ │ └── global.css
│ ├── App.jsx
│ └── main.jsx
│
├── backend/
│ ├── package.json
│ └── src/
│ ├── config/
│ ├── db/
│ ├── middlewares/
│ ├── routes/
│ ├── controllers/
│ ├── services/
│ ├── utils/
│ │ └── id.js
│ ├── app.js
│ └── server.js
│
└── package.json (raiz)

---

# 🔧 Execução do Projeto

## Rodar Fullstack (Frontend + Backend)

npm run dev

Frontend: http://localhost:5173  
Backend: http://localhost:3000

---

## Rodar Apenas Frontend (Landing Page)

npm run dev:front

Deploy recomendado: Netlify

---

## Rodar Apenas Backend

npm run dev:back

---

# 🔌 Comunicação Frontend ↔ Backend

## Proxy Vite (vite.config.js)

server: {
proxy: {
'/api': 'http://localhost:3000',
},
}

## Endpoint padrão

GET /api/health

## Camada HTTP Padronizada

Arquivo: src/services/http.js

Toda requisição frontend deve passar por esta camada.

---

# 🧬 Geração de Identificadores

Utiliza:
nanoid

Localização:
backend/src/utils/id.js

Toda geração de ID deve passar por este utilitário.

---

# 🎨 Tailwind CSS

Instalado via:
npm install tailwindcss @tailwindcss/vite

Configuração no vite.config.js:

import tailwindcss from '@tailwindcss/vite'

plugins: [
react(),
tailwindcss(),
]

Importação centralizada:

src/styles/global.css

Conteúdo:

@import "tailwindcss";

A aplicação deve possuir apenas um ponto de entrada CSS.

---

# 🧩 Modos de Uso

## 1️⃣ Landing Page

Utiliza apenas:
front/

Backend não é necessário.

---

## 2️⃣ Aplicação Fullstack

Utiliza:
front/ + backend/

Backend pode ser hospedado em PaaS temporário ou servidor próprio.

Banco remoto obrigatório em produção.

---

## 3️⃣ SaaS Multi-Tenant

Requer ativação adicional:

- Middleware tenant_id
- Controle de planos
- Feature flags
- Limites por plano

A base estrutural já suporta essa expansão.

---

# 🔐 Boas Práticas Institucionais

- Não duplicar CSS entrypoints
- Não realizar chamadas diretas ao backend fora da camada services
- Não gerar ID manualmente fora do util institucional
- Não misturar lógica de domínio dentro de componentes de UI
- Não alterar estrutura base sem registrar decisão
- Versionar qualquer alteração estrutural
- Utilizar commits padronizados (feat:, fix:, chore:, wip:)

---

# 📌 Observação Final

Este template representa a base técnica institucional da Smarttex.

Qualquer evolução estrutural deve:

1. Ser testada
2. Ser versionada
3. Ser documentada
4. Atualizar este README

Este arquivo deve acompanhar todos os novos projetos criados a partir deste template.

## Conta real e simulados

- Configure a conexão PostgreSQL em `backend/.env` (use `backend/env.exemple` como referência). Não publique o arquivo .env.
- Na raiz: `npm run db:migrate`, `npm run db:generate`, `npm run dev`.
- Cadastre uma conta em /signup e faça login. O painel consulta /api/auth/me; o plano vem da tabela Student. Para testar Pro/Premium localmente, altere planActive do usuário no Prisma Studio, não no StudentPanel.
- Free: duas entregas mensais no total, renovadas à meia-noite em Brasília no primeiro dia do mês. Pro e Premium: sem limite mensal nos simulados permitidos pelo plano; somente Premium permite refazer simulados concluídos.
- Histórico antigo sem plano de origem é preservado e não consome retroativamente a franquia. As tentativas do estudante fictício anterior não são atribuídas automaticamente a novas contas.
- Cadastro local, login, sessão revogável, perfil, metas e troca de senha autenticada estão implementados. OAuth Google, verificação/recuperação via e-mail, checkout de assinatura e redação ainda dependem de implementação/configuração específica.
- Testes de franquia: `npm test`.

## Atualização de 23/12/2026

- Dashboards Free, Pro e Premium com dados reais, cards e skeletons; cores consistentes por plano.
- Free: histórico e sugestões gratuitas, duas tentativas mensais; Pro: evolução mensal, matérias e novos simulados; Premium: recomendações personalizadas por erros/acertos e repetição ilimitada.
- Desempenho, ranking mensal (melhor tentativa por simulado), perfil, meta e benefícios de assinatura integrados. Notas percentuais são estimativas, não TRI oficial.
- Catálogo com pesquisa e filtros por plano, upgrade contextual e sem filtro Bloqueados para Premium; resultados com rolagem.
- JWT assinado HS256 com validação de emissor, público, validade e revogação persistida. Configure JWT_SECRET aleatório de pelo menos 32 bytes no .env; JWT_EXPIRES_IN controla a duração. Sessões antigas exigem novo login. Rotas protegidas retornam ao login se a sessão for inválida.
- Validação: testes automatizados, build e contas sintéticas Free/Pro/Premium testadas na API e no navegador; contas de QA removidas.

### Refinamentos do painel e perfil

- Layout de desempenho baseado na composição anterior, preservando dados reais e filtros por plano.
- Novo campo opcional de apelido no cadastro e perfil. Migração aditiva: execute npm run db:migrate e npm run db:generate e reinicie o backend.
- Ranking mensal e melhor posição histórica recalculada a partir dos meses registrados, considerando alunos ativos. Dashboard Premium exibe as duas posições.
- Nova página 404 responsiva, botões Premium com contraste revisado e cabeçalhos sem ícones decorativos redundantes.
- Card de redação direciona à rota existente e identifica a correção por IA como recurso futuro.
- Validação: 14 testes aprovados, build de produção e ranking/login dos usuários de teste conferidos no banco e API locais.

### Landing page aprovada

- Identidade pública teal, hero original com card de simulado reutilizado e flutuação sutil.
- Seção Produto com demonstração responsiva em computador (16:9), tablet (3:4) e celular (9:20), proporções verificadas e conteúdo sem rolagem interna.
- Seções e etiquetas padronizadas; Pro destacado; FAQ com abertura exclusiva; contatos públicos informados pelo responsável.
- Layout conferido no navegador e build de produção aprovado.
