# Quickstart: Login de Usuário

**Branch**: `001-user-login` | **Date**: 2026-04-19

## Pré-requisitos

1. Supabase CLI instalado (`brew install supabase/tap/supabase`)
2. Docker rodando (necessário para `supabase start`)
3. Variáveis de ambiente configuradas em `.env.local`:
   ```
   NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<valor do supabase start>
   SUPABASE_SERVICE_ROLE_KEY=<valor do supabase start>
   ```

## Setup Local

```bash
# 1. Iniciar Supabase local
supabase start

# 2. Aplicar migrations
supabase db push

# 3. Seed com usuário de teste
supabase db seed

# 4. Iniciar Next.js
npm run dev
```

## Testar o Fluxo de Login

Acesse `http://localhost:3000/login` e use as credenciais do seed:

| Papel         | E-mail                    | Senha      |
|---------------|---------------------------|------------|
| Admin         | admin@test-salon.com      | senha123   |
| Profissional  | pro@test-salon.com        | senha123   |
| Inativo       | inactive@test-salon.com   | senha123   |

### Cenários de Teste

```bash
# Login bem-sucedido → redireciona para /dashboard
# Login com senha errada → erro "E-mail ou senha incorretos"
# Login com conta inativa → erro "Sua conta está inativa"
# Login com campos vazios → erro de validação no formulário
```

## Verificar RLS

```bash
# Confirmar que RLS está habilitado na tabela profiles
supabase db diff --schema public | grep "ENABLE ROW LEVEL SECURITY"

# Rodar testes de RLS
npm test -- features/auth
```

## Parar o Ambiente

```bash
supabase stop
```
