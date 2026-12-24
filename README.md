# 💰 Finance Tracker API

![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=node.js&logoColor=white)
![AdonisJS](https://img.shields.io/badge/AdonisJS-5A45FF?style=for-the-badge&logo=adonisjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-07405E?style=for-the-badge&logo=sqlite&logoColor=white)

Uma REST API criada com AdonisJS (e Typescript), para gerenciar finanças pessoais - incluindo transações, categorias e relatórios

Seguindo uma arquitetura limpa e escalável, e também as convenções do AdonisJS para controllers, services e validators

## 🚀 Features

- 🔐 Autenticação JWT, com login por email e senha ou com Google  
- 🗂 CRUD de categorias e transações  
- 📊 Relatório de receitas, despesas e saldo por intervalo de datas
- 🧱 Arquitetura escalável
- 💾 Banco de dados SQLite em desenvolvimento e Postgres (Supabase) em produção

## 🧱 Estrutura do Projeto

```text
app/
├── controllers/      # Lida com as requisições
├── enums/
├── exceptions/
├── interfaces/
├── middleware/
├── models/
├── services/         # Comunicação com o banco de dados
├── utils/
├── validators/
│
├── config/
├── database/         # Migrations e seeders
├── start/
│   ├── env.ts
│   ├── kernel.ts
│   └── routes.ts     # Definição de rotas da API
│
├── tests/
│
├── .env.example
├── ace.js
├── adonisrc.ts
├── package.json
├── tsconfig.json
└── README.md

```

---

## ⚙️ Setup

### 1️⃣ Clone o repositório

```bash
git clone https://github.com/ribeiro-dev/finance-tracker-api.git
cd finance-tracker-api
```

### 2️⃣ Instale as dependências

```bash
npm install
```

### 3️⃣ Configuração do ambiente

Copie o arquivo de exemplo e ajuste para seu ambiente:

```bash
cp .env.example .env
```

### 4️⃣ Rode as migrations

```bash
node ace migration:run
```

### 5️⃣ Rode a API

```bash
npm run dev
```

Em desenvolvimento a API usa SQLite (`tmp/db.sqlite3`); com `NODE_ENV=production`, usa o Postgres configurado pelas variáveis `DB_*`.

Quando estiver rodando, voce pode acessar:

- API URL → `http://localhost:3333/health`

Se tudo estiver funcionando, a API deve retornar um JSON:

```json
{
  hello: 'world',
}
```

---

## 📊 Exemplos de Endpoints

Todas as rotas abaixo ficam sob o prefixo `/api` (exceto `/health`).

| Method | Endpoint | Description |
|-------|-----------------------|-------------|
| `POST`| `/api/auth/login`     | Login e recebimento do token JWT |
| `POST`| `/api/auth/google`    | Login com Google (código do OAuth) |
| `POST`| `/api/auth/register`  | Cadastro de usuário |
| `GET` | `/api/categories`     | Lista categorias do usuário |
| `POST`| `/api/categories`     | Cria uma nova categoria |
| `GET` | `/api/transactions`   | Lista transações do usuário |
| `POST`| `/api/transactions`   | Cria uma nova transação |
| `GET` | `/api/reports/summary` | Obtém a renda total, despesas e saldo |

---

## 🧠 Destaques do Design

- **Arquitetura Limpa e Escalável** → fácil de escalar conforme necessidade de novas features
- **Injeção de Dependência** → via AdonisJS IoC container  
- **Lucid ORM** → para modelagem e relações do banco de dados
- **Validação & DTOs** → usando a biblioteca Vine.JS

---

## 🐳 Docker

> _Em breve_
