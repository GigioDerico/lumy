# Quickstart: Atualizar Funcionário

**Feature**: 020-update-employee | **Date**: 2026-04-22

## Cenários de Integração

### Cenário 1 — Atualizar só o nome

```
Admin autenticado → PUT /api/employees/9 { name: "Michelle Silva" }
→ 200 { id: 9, name: "Michelle Silva", email: "michelle@studio.com", phone: "(11) 98888-7777", updated_at: "..." }
→ email e phone permanecem inalterados
```

### Cenário 2 — Atualizar só o e-mail

```
Admin autenticado → PUT /api/employees/9 { email: "michelle.nova@studio.com" }
→ 200 { id: 9, name: "Michelle Ferreira", email: "michelle.nova@studio.com", phone: "(11) 98888-7777", updated_at: "..." }
```

### Cenário 3 — Atualizar com e-mail igual ao atual (idempotente)

```
Admin autenticado → PUT /api/employees/9 { email: "michelle@studio.com" }
(email já pertence ao próprio funcionário)
→ 200 { id: 9, ..., email: "michelle@studio.com", updated_at: "..." }
```

### Cenário 4 — Body vazio (nenhum campo)

```
Admin autenticado → PUT /api/employees/9 {}
→ 400 { error: "validation_error", details: "informe ao menos um campo para atualizar" }
```

### Cenário 5 — Nome inválido (< 3 chars)

```
Admin autenticado → PUT /api/employees/9 { name: "Ab" }
→ 400 { error: "validation_error", details: "..." }
```

### Cenário 6 — E-mail duplicado de outro funcionário ativo

```
Admin autenticado → PUT /api/employees/9 { email: "outra@studio.com" }
(outra@studio.com pertence ao funcionário id=5 do mesmo salão)
→ 409 { error: "duplicate_email" }
```

### Cenário 7 — Funcionário não encontrado ou excluído

```
Admin autenticado → PUT /api/employees/999 { name: "Ghost" }
→ 404 { error: "not_found" }
```

### Cenário 8 — Funcionário de outro salão

```
Admin autenticado → PUT /api/employees/7 { name: "Invasor" }
(funcionário 7 pertence a outro salão)
→ 404 { error: "not_found" }
```

### Cenário 9 — :id inválido (não-integer)

```
Admin autenticado → PUT /api/employees/abc { name: "Teste" }
→ 400 { error: "validation_error", details: "id inválido" }
```

### Cenário 10 — Recepcionista sem permissão

```
Recepcionista autenticado → PUT /api/employees/9 { name: "Bloqueado" }
→ 403 { error: "forbidden" }
```

### Cenário 11 — UI Dialog de edição

```
Admin clica no ícone de edição de um funcionário em /funcionarios
→ Dialog abre com campos: Nome, E-mail, Telefone (pré-preenchidos)
→ Admin altera o nome → Salvar
→ 200 → Dialog fecha → lista atualiza automaticamente com novo nome
→ Erros de validação exibidos inline nos campos
```
