# API Contract: Criar Cliente

**Branch**: `008-create-customer` | **Date**: 2026-04-21

---

## POST /api/customers

Cria um novo cliente vinculado ao salão do usuário autenticado.

### Autenticação

- **Requerida**: Sim — cookie de sessão Supabase
- **Roles permitidos**: `admin`, `receptionist`
- **Multi-tenant**: Cliente é criado com `salon_id` do perfil autenticado

### Request Body (JSON)

| Campo       | Tipo   | Obrigatório | Validação                                       |
|-------------|--------|-------------|-------------------------------------------------|
| name        | string | **sim**     | 3–255 caracteres; espaços extras removidos      |
| email       | string | não         | Formato de e-mail válido; único por salão       |
| phone       | string | não         | Formato telefone BR (DDD + 8 ou 9 dígitos)     |
| preferences | object | não         | `{ favorite_services?: number[], notes?: string }` |

**Exemplo**:
```json
{
  "name": "Carol Souza",
  "email": "carol@email.com",
  "phone": "(11) 98888-7777",
  "preferences": {
    "favorite_services": [1, 5],
    "notes": "Adora alongamento"
  }
}
```

**Exemplo mínimo** (apenas `name`):
```json
{ "name": "Carol Souza" }
```

### Response 201 Created

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "name": "Carol Souza",
  "email": "carol@email.com",
  "phone": "(11) 98888-7777",
  "preferences": {
    "favorite_services": [1, 5],
    "notes": "Adora alongamento"
  },
  "created_at": "2026-04-21T10:30:00Z"
}
```

**Campos do response**:

| Campo       | Tipo          | Nullable | Descrição                       |
|-------------|---------------|----------|---------------------------------|
| id          | string (uuid) | não      | Identificador único             |
| name        | string        | não      | Nome normalizado (trimmed)      |
| email       | string        | sim      | E-mail ou null                  |
| phone       | string        | sim      | Telefone ou null                |
| preferences | object        | sim      | Preferências ou null            |
| created_at  | string (ISO)  | não      | Timestamp de criação em UTC     |

### Respostas de Erro

| Status | Código            | Quando ocorre                                       |
|--------|-------------------|-----------------------------------------------------|
| 400    | `validation_error`| Campo `name` ausente/inválido, email inválido, phone inválido |
| 401    | `unauthorized`    | Sessão ausente ou expirada                          |
| 403    | `forbidden`       | Role não autorizado                                 |
| 409    | `duplicate_email` | E-mail já cadastrado no mesmo salão                 |
| 500    | `internal_error`  | Falha ao inserir no banco                           |

**Body de erro 400**:
```json
{
  "error": "validation_error",
  "details": "name must be at least 3 characters"
}
```

**Body de erro 409**:
```json
{ "error": "duplicate_email" }
```

### Comportamentos Especiais

- Campos extras no body são ignorados silenciosamente
- `name` é normalizado com trim antes da persistência
- `email` duplicado em outro salão não causa 409 (unicidade é por salão)
