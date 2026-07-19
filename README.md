# Hub de Conhecimento Académico

Plataforma completa para gestão de conteúdos educativos com submissão, recibos assinados e acompanhamento de progresso.

## Estrutura do Projeto

```
edu-platform/
├── backend/                          # API REST (Express + TypeScript)
│   ├── prisma/
│   │   ├── schema.prisma            # Schema de dados completo
│   │   └── seed.ts                  # Dados de teste
│   ├── src/
│   │   ├── index.ts                 # Entry point do servidor
│   │   ├── lib/
│   │   │   ├── auth.ts             # JWT + hash passwords + receipts
│   │   │   ├── prisma.ts           # Cliente Prisma
│   │   │   ├── rbac.ts             # Role-Based Access Control
│   │   │   ├── storage.ts          # Upload + checksum de ficheiros
│   │   │   └── validation.ts       # Validação + sanitização XSS
│   │   ├── middleware/
│   │   │   ├── auth.ts             # Middleware de autenticação
│   │   │   └── rbac.ts             # Middleware de autorização
│   │   ├── routes/
│   │   │   ├── auth.ts             # Login, registo, perfil
│   │   │   ├── content.ts          # CRUD de conteúdos
│   │   │   ├── disciplines.ts      # Gestão de disciplinas
│   │   │   ├── files.ts            # Upload/download/visualização
│   │   │   ├── progress.ts         # Progresso + dashboard
│   │   │   └── submissions.ts      # Submissões + recibos
│   │   ├── types/
│   │   │   └── index.ts            # Tipos TypeScript
│   │   ├── uploads/                # Ficheiros enviados
│   │   └── receipts/               # PDFs de recibo gerados
│   └── __tests__/
│       ├── auth.test.ts            # Testes de auth + validação
│       ├── content.test.ts         # Testes de validação de conteúdo
│       └── rbac.test.ts            # Testes de RBAC
│
├── frontend/                         # SPA (React + Vite + Tailwind)
│   ├── src/
│   │   ├── App.tsx                 # Router principal
│   │   ├── main.tsx                # Entry point
│   │   ├── index.css               # Estilos Tailwind
│   │   ├── lib/
│   │   │   └── api.ts              # Cliente API
│   │   ├── context/
│   │   │   └── AuthContext.tsx      # Context de autenticação
│   │   ├── components/
│   │   │   ├── ProgressBar.tsx     # Barra de progresso reutilizável
│   │   │   └── FileUpload.tsx      # Upload de ficheiros
│   │   └── pages/
│   │       ├── LoginPage.tsx       # Login
│   │       ├── RegisterPage.tsx    # Registo
│   │       ├── FeedPage.tsx        # Feed principal com filtros
│   │       ├── ContentDetailPage.tsx # Detalhe de conteúdo
│   │       ├── FileViewerPage.tsx  # Visualizador de PDF/imagens
│   │       ├── DashboardPage.tsx   # Dashboard do aluno
│   │       ├── CreateContentPage.tsx # Formulário de publicação
│   │       └── SubmissionsPage.tsx  # Submissões + recibos
│   └── public/
│
└── README.md
```

## Setup Rápido

### Backend

```bash
cd backend
npm install
cp .env.example .env  # ou configure manualmente
npx prisma db push
npx prisma db seed
npm run dev
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

### Contas de Teste

| Email | Password | Role |
|-------|----------|------|
| admin@edu.pt | Admin123! | ADMIN |
| docente@edu.pt | Docente123! | DOCENTE |
| aluno@edu.pt | Aluno123! | ALUNO |

## Endpoints da API

### Autenticação
- `POST /api/auth/register` - Registar utilizador
- `POST /api/auth/login` - Login
- `GET /api/auth/me` - Perfil atual

### Conteúdos
- `GET /api/contents` - Listar (paginação, filtros)
- `GET /api/contents/:id` - Detalhe com sessões
- `POST /api/contents` - Criar (DOCENTE/ADMIN)
- `PUT /api/contents/:id` - Atualizar
- `DELETE /api/contents/:id` - Eliminar

### Submissões + Recibos
- `POST /api/submissions` - Submeter trabalho com ficheiro (ALUNO, multipart/form-data)
  - Campos: `contentId` + ficheiro (`file`)
  - Tipos aceites: PDF, DOCX, PPTX, ZIP
  - Máx 50MB
- `GET /api/submissions` - Listar submissões
- `GET /api/submissions/:id/file` - Visualizar/descarregar ficheiro submetido (`?download=1` para download)
- `GET /api/submissions/:id/receipt?format=pdf|json` - Descarregar recibo
- `GET /api/submissions/:id/verify` - Verificar integridade do hash

### Ficheiros
- `POST /api/files/upload` - Upload (DOCENTE/ADMIN)
- `GET /api/files/view/:id` - Visualizar (streaming HTTP range)
- `GET /api/files/download/:id` - Descarregar

### Progresso
- `GET /api/progress/content/:contentId` - Progresso por conteúdo
- `POST /api/progress/session/:sessionId/complete` - Marcar sessão concluída
- `GET /api/progress/dashboard` - Dashboard agregado

### Disciplinas
- `GET /api/disciplines` - Listar
- `GET /api/disciplines/:id` - Detalhe com conteúdos
- `POST /api/disciplines` - Criar (ADMIN)
- `PUT /api/disciplines/:id` - Atualizar (ADMIN)
- `DELETE /api/disciplines/:id` - Eliminar (ADMIN)
- `GET /api/disciplines/:id/students` - Listar alunos com estado de submissão (DOCENTE/ADMIN)
- `POST /api/disciplines/:id/sessions` - Criar sessão (DOCENTE/ADMIN)

### Sessões
- `PUT /api/disciplines/sessions/:sessionId` - Atualizar sessão (DOCENTE/ADMIN)
- `DELETE /api/disciplines/sessions/:sessionId` - Eliminar sessão (DOCENTE/ADMIN)

### Links Externos
- `POST /api/links` - Criar link por sessão (DOCENTE/ADMIN)
- `GET /api/links/session/:sessionId` - Listar links da sessão
- `DELETE /api/links/:id` - Eliminar link (DOCENTE/ADMIN)

### Avaliação
- `PATCH /api/submissions/:id/grade` - Avaliar submissão com nota 0-20 + feedback (DOCENTE/ADMIN)

## Funcionalidades Implementadas

### Recibo de Submissão
- Hash HMAC-SHA256 assinado com chave do servidor
- PDF gerado automaticamente com detalhes da submissão e ficheiro submetido
- Download em formato PDF ou JSON
- Endpoint de verificação de integridade

### Submissão de Ficheiros (Aluno)
- Upload via drag-and-drop ou clique para selecionar
- Aceita PDF, DOCX, PPTX, ZIP (máx 50MB)
- Validação de extensão e MIME type no frontend e backend
- Checksum SHA-256 do ficheiro submetido
- Visualização e download do ficheiro submetido

### Visualizador Nativo
- PDF renderizado via iframe com toolbar nativo
- Streaming HTTP com suporte a range requests
- PPTX com opção de download (conversão backend pendente)

### Obrigatoriedade Inteligente
- Sessão marcada como "Aguarda materiais" quando ficheiros obrigatórios não foram carregados
- Verificação automática no frontend e backend

### RBAC com 3 Níveis
- ADMIN: acesso total
- DOCENTE: gerir conteúdos, sessões, links, ficheiros, avaliar submissões, ver alunos
- ALUNO: visualizar, submeter, acompanhar progresso

### Painel do Docente
- Dashboard com lista de alunos por disciplina e estado de entrega
- Criação/edição/eliminação de sessões (módulos)
- Links externos por sessão (YouTube, artigos)
- Toggle visibilidade de ficheiros (ocultar/mostrar aos alunos)
- Avaliação com nota (0-20) e feedback privado por submissão
- Visualizador PDF integrado para ler submissões directamente no portal
- Upload de materiais: PDF, DOCX, PPTX, ZIP

### Segurança
- JWT com expiração
- Sanitização contra XSS em todos os inputs
- Upload limitado a 50MB com whitelist de MIME types
- Checksum SHA-256 em todos os ficheiros

### Performance
- Paginação cursor-based em conteúdos
- Lazy loading de ficheiros
- Cache de autenticação via JWT

### UI/UX
- Design mobile-first responsivo
- Cards de conteúdo com categoria em destaque
- Dashboard com barra de progresso agregada
- Máximo 3 cliques para aceder a qualquer recurso
