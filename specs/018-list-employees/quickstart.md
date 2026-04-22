# Quickstart: Listar Funcionários

**Feature**: 018-list-employees | **Date**: 2026-04-22

## Cenários de Integração

### Cenário 1 — Listagem padrão (sem filtros)

```
Admin autenticado → GET /api/employees
→ 200 {
    page: 1, limit: 20, total: 8, pages: 1,
    employees: [{ id: 3, name: "Michelle Ferreira", total_services: 156, total_commissions: 2340.00, ... }]
  }
```

### Cenário 2 — Paginação

```
Admin autenticado → GET /api/employees?page=2&limit=5
→ 200 { page: 2, limit: 5, total: 8, pages: 2, employees: [...3 registros...] }
```

### Cenário 3 — Busca por nome

```
Admin autenticado → GET /api/employees?search=Michelle
→ 200 { total: 1, employees: [{ name: "Michelle Ferreira", ... }] }
```

### Cenário 4 — Busca sem resultados

```
Admin autenticado → GET /api/employees?search=xyznonexistent
→ 200 { total: 0, pages: 0, employees: [] }
```

### Cenário 5 — Funcionário sem serviços (métricas zeradas)

```
Admin autenticado → GET /api/employees
→ employee: { id: 7, name: "Novo Funcionário", total_services: 0, total_commissions: 0.00 }
```

### Cenário 6 — Recepcionista sem permissão

```
Recepcionista autenticado → GET /api/employees
→ 403 { error: "forbidden" }
```

### Cenário 7 — Sem autenticação

```
GET /api/employees (sem cookie)
→ 401 { error: "unauthorized" }
```

### Cenário 8 — Parâmetros inválidos

```
GET /api/employees?page=0
→ 400 { error: "invalid_params", details: "..." }

GET /api/employees?limit=200
→ 400 { error: "invalid_params", details: "..." }
```

## UI — Página de Funcionários

A página `app/(dashboard)/funcionarios/page.tsx` renderiza `<EmployeesList />` que:
1. Exibe campo de busca com debounce de 400ms
2. Renderiza lista com avatar (iniciais), nome, e-mail/telefone, total de serviços e comissões
3. Exibe skeleton durante carregamento
4. Suporta paginação com botões anterior/próximo
5. Tokens de cor: `bg-primary` (Plum-600), `text-muted-foreground` (Slate), `bg-muted` (Cream)
