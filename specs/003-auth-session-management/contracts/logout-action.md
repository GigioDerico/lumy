# Contract: Server Action — logout

**Feature**: Gerenciamento de Sessão Auth  
**Date**: 2026-04-19  
**Caminho**: `features/auth/actions/logout.ts`

## Input
Nenhum parâmetro — a sessão é lida dos cookies pelo Supabase server client.

## Output
Não retorna — sempre chama `redirect('/login')` após `signOut()`.

## Comportamento

| Condição | Resultado |
|----------|-----------|
| Sessão ativa | `signOut()` revoga sessão + limpa cookies + `redirect('/login')` |
| Sem sessão (já deslogado) | `redirect('/login')` diretamente |
| Erro Supabase | `redirect('/login')` (logout é best-effort — usuário deve sair) |

## Componente UI — LogoutButton

**Caminho**: `features/auth/components/logout-button.tsx`  
**Tipo**: Client Component

```tsx
// Integração com LumyHeader (lumy-design-system/project/ui_kits/app/Header.jsx)
// O botão fica no dropdown do área lumy-user (avatar + nome + papel)
```

### Aparência (Lumy Design System)

| Estado | Estilo |
|--------|--------|
| Default | Texto `--lumy-slate` (#667085), ícone `log-out` (Lucide), sem background |
| Hover | Background `--lumy-plum-50` (#F7EFF3), texto `--lumy-plum-600` |
| Loading (pending) | Spinner, texto "Saindo…", desabilitado |

### Código de referência
```typescript
'use client'
import { useTransition } from 'react'
import { logout } from '../actions/logout'

export function LogoutButton() {
  const [isPending, startTransition] = useTransition()
  return (
    <button
      onClick={() => startTransition(() => logout())}
      disabled={isPending}
      className="lumy-menu-item"  // token do design system
    >
      {isPending ? 'Saindo…' : 'Sair'}
    </button>
  )
}
```
