# BUILDER PLATFORM - QUICK START CHECKLIST

## 🚀 INÍCIO IMEDIATO (HOJE)

### Setup Básico (2-3 horas)
```bash
# 1. Verificar estrutura
cd zhex-builder
ls -la

# 2. Instalar dependências
npm install

# 3. Copiar schema Prisma
cp docs/BUILDER_SCHEMA.prisma prisma/schema.prisma

# 4. Setup .env
cat > .env << EOF
DATABASE_URL="postgresql://user:password@localhost:5432/builder?schema=public"
REDIS_HOST=localhost
REDIS_PORT=6379
ANTHROPIC_API_KEY=your_key_here
JWT_SECRET=your_jwt_secret
EOF

# 5. Docker Compose
cat > docker-compose.yml << EOF
version: '3.8'
services:
  postgres:
    image: postgres:15
    environment:
      POSTGRES_USER: user
      POSTGRES_PASSWORD: password
      POSTGRES_DB: builder
    ports:
      - "5432:5432"
  
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
EOF

docker-compose up -d

# 6. Prisma
npx prisma generate
npx prisma migrate dev --name init

# 7. Validar
npm run build
```

---

## 📋 CHECKLIST DIÁRIO

### Dia 1: Foundation
- [ ] Prisma schema implementado
- [ ] Docker Compose rodando (PostgreSQL + Redis)
- [ ] Estrutura Clean Architecture criada
- [ ] BaseAgent abstract class criada
- [ ] AnthropicAdapter básico funcionando

### Dia 2: Auth & Modules
- [ ] AuthModule integrado
- [ ] PrismaModule criado
- [ ] RedisModule criado
- [ ] ConfigModule criado
- [ ] Testes de conexão passando

### Dia 3: Frontend Setup
- [ ] Next.js 15 configurado
- [ ] Páginas de login/register
- [ ] Dashboard layout
- [ ] Monaco Editor renderizando

### Dia 4-5: PlannerAgent
- [ ] PlannerAgent implementado
- [ ] Use case de planejamento
- [ ] Endpoint de trigger
- [ ] Teste end-to-end funcionando

### Dia 6-7: CodeAgent
- [ ] CodeAgent básico
- [ ] File management
- [ ] Pipeline Planner → CodeAgent
- [ ] Geração de 3+ arquivos funcionais

### Dia 8-9: Project Flow
- [ ] Create project use case
- [ ] Project controller
- [ ] Frontend: create project page
- [ ] Project list & details

### Dia 10-12: Editor
- [ ] File explorer component
- [ ] Monaco editor completo
- [ ] File save logic
- [ ] Multiple tabs

### Dia 13-14: Export
- [ ] Export use case
- [ ] ZIP generation
- [ ] Download funcionando

---

## 🎯 VALIDAÇÃO RÁPIDA

### Teste 1: Backend Funciona
```bash
npm run start:dev
# Acessar http://localhost:3000
# Deve retornar status 200
```

### Teste 2: Database Conectado
```bash
npx prisma studio
# Abrir http://localhost:5555
# Deve mostrar tabelas
```

### Teste 3: Redis Conectado
```bash
redis-cli ping
# Deve retornar PONG
```

### Teste 4: Frontend Funciona
```bash
cd ../zhx-admin  # ou criar frontend
npm run dev
# Acessar http://localhost:3001
# Deve carregar página
```

---

## ⚡ COMANDOS ÚTEIS

### Desenvolvimento
```bash
# Backend
npm run start:dev          # Dev mode
npm run build             # Build
npm run test              # Unit tests
npm run test:e2e          # E2E tests

# Database
npx prisma migrate dev    # Nova migration
npx prisma studio         # DB GUI
npx prisma db seed        # Seed data

# Frontend
npm run dev               # Dev mode
npm run build             # Build
npm run lint              # Lint
```

### Debug
```bash
# Ver logs
docker-compose logs -f postgres
docker-compose logs -f redis

# Reset database
npx prisma migrate reset

# Clear Redis
redis-cli FLUSHALL
```

---

## 🐛 TROUBLESHOOTING

### Erro: "Cannot find module"
```bash
rm -rf node_modules package-lock.json
npm install
```

### Erro: "Database connection failed"
```bash
docker-compose down
docker-compose up -d
# Aguardar 10s
npx prisma migrate dev
```

### Erro: "Prisma Client not generated"
```bash
npx prisma generate
```

### Erro: "Redis connection failed"
```bash
docker-compose restart redis
redis-cli ping
```

---

## 📝 NOTAS RÁPIDAS

### Estrutura de Pastas
```
zhex-builder/
├── src/
│   ├── domain/          # Entidades
│   ├── application/     # Use cases
│   ├── infra/           # Implementações
│   └── shared/          # Utils
├── prisma/
│   └── schema.prisma
└── docs/                # Documentação
```

### Ordem de Implementação
1. **Domain** → Entidades primeiro
2. **Repositories** → Interfaces depois implementações
3. **Use Cases** → Lógica de negócio
4. **Controllers** → Endpoints
5. **Frontend** → UI

### Prioridades
1. **CRITICAL**: Auth, Database, BaseAgent
2. **HIGH**: PlannerAgent, CodeAgent, Editor
3. **MEDIUM**: File management, Export
4. **LOW**: Polish, Testing, Docs

---

**Checklist criado. Começar pelo Dia 1 agora.**

*JARVIS//ZHEX - CTO Protocols • Arcane Edition*

