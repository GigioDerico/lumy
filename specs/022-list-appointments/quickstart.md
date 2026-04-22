# Quickstart: Listar Agendamentos

**Feature**: 022-list-appointments | **Date**: 2026-04-22

## Cenários de Integração

### Cenário 1 — Lista sem filtros (admin)

```
Admin autenticado → GET /api/appointments
→ 200 { page: 1, limit: 20, total: 127, appointments: [...] }
→ Array com até 20 agendamentos, ordenados por start_time DESC
→ Cada item contém customer, service, employee embutidos
```

### Cenário 2 — Filtrar por data

```
Admin autenticado → GET /api/appointments?date=2026-04-19
→ 200 { page: 1, limit: 20, total: 8, appointments: [...] }
→ Apenas agendamentos do dia 19/04/2026 (no fuso São Paulo)
```

### Cenário 3 — Paginação

```
Admin autenticado → GET /api/appointments?page=2
(existem 35 agendamentos no total)
→ 200 { page: 2, limit: 20, total: 35, appointments: [...15 items...] }
```

### Cenário 4 — Filtro por status

```
Admin autenticado → GET /api/appointments?status=Confirmado
→ 200 com apenas agendamentos com status "Confirmado"
```

### Cenário 5 — Filtros combinados

```
Admin autenticado → GET /api/appointments?date=2026-04-19&employee_id={uuid-michelle}&status=Pendente
→ 200 com agendamentos da Michelle no dia 19/04 com status Pendente
```

### Cenário 6 — Profissional vê apenas os próprios agendamentos

```
Profissional autenticado → GET /api/appointments
(perfil vinculado ao employee_id interno do funcionário)
→ 200 com apenas os agendamentos onde employee_id = UUID do profissional autenticado
→ Mesmo que passe employee_id diferente na query, o filtro automático prevalece
```

### Cenário 7 — Profissional com filtro por data

```
Profissional autenticado → GET /api/appointments?date=2026-04-19
→ 200 com apenas os próprios agendamentos do dia 19/04
```

### Cenário 8 — Data inválida

```
Admin autenticado → GET /api/appointments?date=19-04-2026
→ 400 { error: "validation_error", details: "date deve estar no formato YYYY-MM-DD" }
```

### Cenário 9 — employee_id UUID inválido

```
Admin autenticado → GET /api/appointments?employee_id=nao-é-uuid
→ 400 { error: "validation_error", details: "..." }
```

### Cenário 10 — Salão sem agendamentos

```
Admin autenticado → GET /api/appointments
(salão recém criado, sem agendamentos)
→ 200 { page: 1, limit: 20, total: 0, appointments: [] }
```

### Cenário 11 — Sem autenticação

```
GET /api/appointments (sem cookie de sessão)
→ 401 { error: "unauthorized" }
```

### Cenário 12 — UI Lista de Agendamentos

```
Admin navega para /agendamentos
→ Página carrega com lista paginada de agendamentos
→ Seletor de data filtra por dia (padrão: hoje)
→ Filtro de status disponível
→ Cada linha mostra cliente, serviço, funcionário, horário e status
→ Paginação navega entre páginas
```
