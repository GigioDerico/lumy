# Quickstart: Registro de Novo Usuário

**Branch**: `002-user-registration` | **Date**: 2026-04-19

## Pré-requisitos

1. Supabase CLI instalado e Docker rodando
2. `.env.local` configurado (mesmo do 001-user-login)
3. Migrations do 001-user-login já aplicadas (ou rodar tudo junto)

## Setup Local

```bash
# 1. Iniciar Supabase local
supabase start

# 2. Aplicar todas as migrations (001 a 004)
supabase db push

# 3. Verificar que a RPC foi criada
supabase db diff --schema public | grep register_salon_admin

# 4. Iniciar Next.js
npm run dev
```

## Testar o Fluxo de Registro

Acesse `http://localhost:3000/register`.

### Cenário 1 — Registro bem-sucedido

| Campo | Valor |
|-------|-------|
| Nome | Maria da Silva |
| E-mail | maria@novosalon.com |
| Senha | Senha@Forte1 |
| Confirmar senha | Senha@Forte1 |
| Nome do salão | Salão Nova |

**Resultado esperado**: Redirecionamento para `/dashboard`. Verificar no Supabase Studio que `auth.users`, `salons` e `profiles` foram criados com `salon_id` correspondente.

### Cenário 2 — E-mail duplicado

Repetir o mesmo e-mail do Cenário 1.  
**Resultado esperado**: Mensagem "Este e-mail já está cadastrado. Faça login ou use outro e-mail."

### Cenário 3 — Senha fraca

Usar senha `senha123` (sem maiúscula e sem especial).  
**Resultado esperado**: Erro inline "A senha deve ter 8+ caracteres, maiúscula, minúscula, número e símbolo."

### Cenário 4 — Senhas não coincidem

Senha: `Senha@Forte1` | Confirmar: `Senha@Forte2`  
**Resultado esperado**: Erro inline em confirmar senha "As senhas não coincidem."

### Cenário 5 — Campos obrigatórios ausentes

Submeter com nome em branco.  
**Resultado esperado**: Erro inline "Nome deve ter ao menos 3 caracteres."

## Verificar Multi-Tenancy

```bash
# Criar dois usuários de salões diferentes e confirmar isolamento
# Usuário A não deve ver dados do salão B via RLS
supabase db reset --debug
```

## Verificar Design System Lumy

- Background da página: `#FAF7F5` (cream)
- Botão "Criar conta": background `#6F2D5C` (plum), hover `#5A234A`
- Inputs com foco: ring `#6F2D5C`
- Erros: texto `#DC2626`
- Fonte: Inter em todos os elementos

## Parar o Ambiente

```bash
supabase stop
```
