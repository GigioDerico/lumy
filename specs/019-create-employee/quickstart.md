# Quickstart: Criar Funcionário

**Feature**: 019-create-employee | **Date**: 2026-04-22

## Cenários de Integração

### Cenário 1 — Criação mínima (só nome)

```
Admin autenticado → POST /api/employees { name: "Ana Paula" }
→ 201 { id: 9, name: "Ana Paula", email: null, phone: null, created_at: "..." }
→ Funcionário aparece em GET /api/employees
```

### Cenário 2 — Criação completa com user_id

```
Admin autenticado → POST /api/employees {
  name: "Michelle Ferreira",
  email: "michelle@studio.com",
  phone: "(11) 98888-7777",
  user_id: 5
}
→ 201 { id: 9, name: "Michelle Ferreira", email: "michelle@studio.com", phone: "(11) 98888-7777", created_at: "..." }
```

### Cenário 3 — Nome inválido (< 3 chars)

```
Admin autenticado → POST /api/employees { name: "Ab" }
→ 400 { error: "validation_error", details: "nome deve ter ao menos 3 caracteres" }
```

### Cenário 4 — E-mail duplicado no salão

```
Admin autenticado → POST /api/employees { name: "Novo", email: "michelle@studio.com" }
(michelle@studio.com já cadastrado no salão)
→ 409 { error: "duplicate_email" }
```

### Cenário 5 — user_id inexistente

```
Admin autenticado → POST /api/employees { name: "Carlos", user_id: 999 }
(profiles.public_id 999 não existe)
→ 422 { error: "user_not_found" }
```

### Cenário 6 — user_id já vinculado a outro funcionário

```
Admin autenticado → POST /api/employees { name: "Carlos", user_id: 5 }
(user_id 5 já é funcionário em outro salão)
→ 409 { error: "duplicate_user" }
```

### Cenário 7 — Recepcionista sem permissão

```
Recepcionista autenticado → POST /api/employees { name: "Carlos" }
→ 403 { error: "forbidden" }
```

### Cenário 8 — UI Dialog

```
Admin clica "Novo Funcionário" na página /funcionarios
→ Dialog abre com campos: Nome*, E-mail, Telefone, ID do Usuário
→ Admin preenche Nome + E-mail → Salvar
→ 201 → Dialog fecha → lista atualiza automaticamente
→ Erros de validação exibidos inline nos campos
```
