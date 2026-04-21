# API Contract: Listar Clientes

**Branch**: `007-list-customers` | **Date**: 2026-04-21

---

## GET /api/customers

Lista paginada de clientes do salão autenticado, com métricas de relacionamento.

### Autenticação

- **Requerida**: Sim — cookie de sessão Supabase
- **Roles permitidos**: `admin`, `receptionist`
- **Multi-tenant**: Retorna apenas clientes do `salon_id` do perfil autenticado

### Query Parameters

| Parâmetro | Tipo    | Padrão | Máximo | Descrição                                  |
|-----------|---------|--------|--------|--------------------------------------------|
| page      | integer | 1      | —      | Número da página (começa em 1)             |
| limit     | integer | 20     | 100    | Itens por página                           |
| search    | string  | —      | —      | Busca parcial case-insensitive em nome, e-mail ou telefone |

### Response 200 OK

```json
{
  "page": 1,
  "limit": 20,
  "total": 141,
  "pages": 8,
  "customers": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "name": "Heloisa Silva",
      "email": "heloisa@email.com",
      "phone": "(11) 99999-8888",
      "preferences": {
        "favorite_services": [1, 5, 12],
        "notes": "Alergia a ácido acrílico"
      },
      "total_appointments": 15,
      "total_spent": 2250.00,
      "last_appointment": "2026-04-18T14:00:00Z",
      "created_at": "2025-01-10T10:00:00Z"
    }
  ]
}
```

**Campos do objeto `customer`**:

| Campo               | Tipo           | Nullable | Descrição                                               |
|---------------------|----------------|----------|---------------------------------------------------------|
| id                  | string (uuid)  | não      | Identificador único                                     |
| name                | string         | não      | Nome completo                                           |
| email               | string         | sim      | E-mail (null se não cadastrado)                         |
| phone               | string         | sim      | Telefone (null se não cadastrado)                       |
| preferences         | object         | sim      | Preferências (null se não cadastrado)                   |
| preferences.favorite_services | number[] | sim | IDs dos serviços favoritos                        |
| preferences.notes   | string         | sim      | Observações e anotações do cliente                      |
| total_appointments  | integer        | não      | Total de agendamentos não deletados                     |
| total_spent         | number         | não      | Total gasto em reais (0.0 se nunca pagou)               |
| last_appointment    | string (ISO)   | sim      | Data/hora do último agendamento Finalizado (null se nenhum) |
| created_at          | string (ISO)   | não      | Data de cadastro do cliente                             |

### Respostas de Erro

| Status | Código                | Descrição                                    |
|--------|-----------------------|----------------------------------------------|
| 400    | `invalid_params`      | `page < 1`, `limit < 1` ou `limit > 100`    |
| 401    | `unauthorized`        | Sessão ausente ou expirada                   |
| 403    | `forbidden`           | Role não autorizado                          |
| 500    | `internal_error`      | Falha ao consultar o banco                   |

**Body de erro 400**:
```json
{
  "error": "invalid_params",
  "details": "limit must be between 1 and 100"
}
```

**Body de erro 401/403**:
```json
{ "error": "unauthorized" }
```

### Casos Especiais

- `search` vazio (`""`) equivale a sem filtro — retorna todos os clientes
- `page` maior que `pages` retorna `customers: []` com `total` correto
- Clientes sem agendamentos finalizados: `last_appointment: null`
- Clientes sem comandas pagas: `total_spent: 0`
