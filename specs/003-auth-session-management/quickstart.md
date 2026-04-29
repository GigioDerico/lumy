# Quickstart: Gerenciamento de Sessão Auth

**Branch**: `003-auth-session-management` | **Date**: 2026-04-19

## Pré-requisitos

- Supabase local rodando (`supabase start`)
- Features 001 e 002 implementadas (usuários e salões no seed)
- Variável `NEXT_PUBLIC_SITE_URL=http://localhost:3000` em `.env.local`

## Testar Proteção de Rotas (US1)

```bash
npm run dev
```

| Cenário | Ação | Esperado |
|---------|------|----------|
| Sem sessão → rota protegida | Acessar `localhost:3000/dashboard` | Redirect para `/login?redirectTo=%2Fdashboard` |
| Com sessão → `/login` | Acessar `/login` logado como admin | Redirect para `/dashboard` |
| Token expirado | Aguardar expiração simulada | Renovação transparente, sem logout |

## Testar Recuperação de Senha (US2)

```bash
# Verificar que Supabase está configurado para enviar e-mails em dev
# (Supabase local usa Inbucket: http://localhost:54324)
```

| Passo | Ação | Esperado |
|-------|------|----------|
| 1 | Acessar `/forgot-password`, submeter admin@test-salon.com | Mensagem de confirmação (verde, plum-50) |
| 2 | Abrir `localhost:54324` (Inbucket), encontrar e-mail de recuperação | E-mail com link de redefinição |
| 3 | Clicar no link → `/auth/callback?code=xxx` → `/reset-password` | Página de nova senha carrega |
| 4 | Submeter `NovaSenha@123` | Redirect para `/login?reset=success` |
| 5 | Login com `NovaSenha@123` | Acesso concedido |
| 6 | Reutilizar o mesmo link | Mensagem "link expirado ou inválido" |

## Testar Logout (US3)

| Cenário | Ação | Esperado |
|---------|------|----------|
| Logout básico | Clicar "Sair" no header | Redirect para `/login` |
| Reutilizar sessão | Após logout, acessar `/dashboard` | Redirect para `/login` |
| Loading state | Clicar "Sair" (observar) | Botão desabilitado com "Saindo…" brevemente |

## Verificar Design System Lumy

- Páginas `/forgot-password` e `/reset-password`: background cream `#FAF7F5`, card branco, botão plum `#6F2D5C`
- Erros de validação: vermelho `#DC2626` (--lumy-danger)
- Mensagem de sucesso após solicitar recuperação: verde `#16A34A` com fundo `#F7EFF3`
- Botão "Sair" no header: integrado na área `lumy-user` do LumyHeader
- Hover no botão "Sair": fundo `#F7EFF3` (plum-50), texto `#6F2D5C`
- Fonte em todos os elementos: Inter

## Parar o Ambiente

```bash
supabase stop
```
