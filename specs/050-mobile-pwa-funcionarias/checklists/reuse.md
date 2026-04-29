# Checklist — Reuso de Backend

Validar antes de criar qualquer endpoint novo: o objetivo declarado é **reaproveitar ao máximo** o backend existente.

## Regras

1. **Não criar endpoint novo se um existente já entrega o dado** — adicione query param se a forma precisar mudar levemente.
2. **Toda rota nova mora em `app/api/mobile/*`** — facilita auditar surface mobile.
3. **Nenhuma rota mobile usa service role key** — sempre cliente Supabase com cookies da sessão.
4. **RLS é a única autorização** — código de rota só **filtra/agrega**, não autoriza.
5. **Tipos de retorno reutilizam `database.types.ts`** — sem DTOs duplicados.

## Mapa de reuso (cópia de research §D-03)

| Funcionalidade | Decisão | Endpoint |
|---|---|---|
| Login | ♻️ Reuso | Server Action existente |
| Lista comandas em aberto | ♻️ Reuso | `GET /api/comandas/board` |
| Detalhe comanda | ♻️ Reuso | `GET /api/comandas/[id]` |
| Itens de comanda CRUD | ♻️ Reuso | `app/api/comandas/[id]/items` |
| Status de comanda | ♻️ Reuso | `PATCH /api/comandas/[id]/status` |
| Nova comanda manual | ♻️ Reuso | `POST /api/comandas` |
| Comanda de agendamento | ♻️ Reuso | `POST /api/comandas/from-appointment` |
| Catálogo serviços | ♻️ Reuso | `GET /api/services` |
| Agenda (filtrada por funcionária logada) | 🆕 Novo | `GET /api/mobile/agenda` |
| Ganhos do período | 🆕 Novo | `GET /api/mobile/ganhos` |
| Dados do perfil | ♻️ Reuso | `GET /api/employees/[id]` |
| Logout | ♻️ Reuso | Server Action |

## Para cada endpoint novo

- [ ] Justificativa de **por que não dá para reusar** está documentada
- [ ] RLS testada (acesso indevido falha)
- [ ] Tipos do retorno derivados de `database.types.ts`
- [ ] Performance: query rodada com EXPLAIN; índice criado se ≥ 100ms p95
- [ ] Teste de integração com BD de teste
- [ ] Rate limit / abuse: nenhum endpoint mobile aceita parâmetros que escalem privilégio (ex.: `?employee_id=` arbitrário — sempre derivar de `auth.uid()`)

## Auditoria de RLS (pré-implementação)

- [ ] `appointments`: policy SELECT permite `professional` ler apenas onde `employee_id` mapeia para seu `auth.uid()`
- [ ] `comandas`: policy SELECT permite `professional` ler todas do `salon_id` da sua sessão
- [ ] `comanda_items`: policy SELECT — confirmar regra de produto (todos do salão vs. só seus)
- [ ] `employees`: policy SELECT permite `professional` ler o próprio registro
- [ ] Tentativa via SQL: `set role authenticated; set request.jwt.claim.sub = '<outra funcionária>';` — leitura de dados alheios deve retornar zero linhas
