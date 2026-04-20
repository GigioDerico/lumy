# Contract: middleware.ts

**Feature**: Gerenciamento de Sessão Auth — Proteção de Rotas  
**Date**: 2026-04-19  
**Caminho**: `middleware.ts` (raiz do projeto)

## Comportamento

| Condição | Ação |
|----------|------|
| Rota protegida + sem sessão | `redirect('/login?redirectTo=<rota-original>')` |
| Rota protegida + sessão válida | `next()` — continua normalmente |
| Rota protegida + token expirado | `@supabase/ssr` renova + `next()` |
| `/login` ou `/register` + sessão ativa (admin) | `redirect('/dashboard')` |
| `/login` ou `/register` + sessão ativa (profissional) | `redirect('/agenda')` |
| `/login` ou `/register` + sessão ativa (recepcionista) | `redirect('/recepcao')` |
| `/forgot-password` + sessão ativa | `redirect('/')` (já autenticado) |

## Rotas protegidas (matcher)

```
/dashboard/**
/agenda/**
/recepcao/**
/finance/**
/services/**
/mobile/**
```

## Rotas auth (redirect se autenticado)

```
/login
/register
/forgot-password
```

## Parâmetro redirectTo

- Preservado como query param: `/login?redirectTo=%2Fdashboard%2Fagendamentos`
- Após login bem-sucedido, o Server Action usa `redirectTo` se presente (feature 001 deve ler este parâmetro)
