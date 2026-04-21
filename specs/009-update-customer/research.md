# Research: Atualizar Cliente

**Branch**: `009-update-customer` | **Date**: 2026-04-21

## Decisões Técnicas

---

### 1. Rota Dinâmica para o Endpoint PUT

**Decision**: Criar `app/api/customers/[id]/route.ts` com `export async function PUT()`.

**Rationale**: Next.js App Router exige um segmento dinâmico `[id]` para capturar o parâmetro de path. O arquivo `app/api/customers/route.ts` (GET + POST) permanece inalterado; o handler PUT fica em arquivo separado dentro de `[id]/`.

**Alternatives considered**:
- Query param `?id=`: não segue REST — PUT em recurso identificado usa path param
- Middleware rewrite: desnecessário, complexidade sem benefício

---

### 2. Migration: coluna `updated_at`

**Decision**: Criar migration `013_update_customers_add_updated_at.sql` que adiciona `updated_at timestamptz NOT NULL DEFAULT now()` e um trigger `set_updated_at` para atualizar automaticamente no UPDATE.

**Rationale**: A tabela `customers` (migration 006) não possui `updated_at`. O trigger é necessário para que a coluna reflita o momento exato de qualquer UPDATE, sem depender de código de aplicação.

**Alternatives considered**:
- Atualizar `updated_at` no código da aplicação (`SET updated_at = now()`): funciona, mas é frágil se houver outras mutações diretas no banco
- Usar `created_at` como substituto: não reflete atualizações; incorreto

---

### 3. Verificação de Unicidade de E-mail (excluindo o próprio cliente)

**Decision**: Checar duplicata com `.eq('salon_id', salonId).eq('email', email).neq('id', customerId).maybeSingle()` antes do UPDATE.

**Rationale**: Mesmo padrão da feature #10 (create-customer), com adição de `.neq('id', customerId)` para excluir o próprio cliente da verificação. Isso garante que atualizar o e-mail para o mesmo valor atual retorna 200 sem falso positivo de duplicata (cenário #7 da spec).

**Alternatives considered**:
- Capturar constraint UNIQUE `23505`: requer índice UNIQUE na tabela + parsing de mensagem; mais frágil
- Omitir a checagem se e-mail não mudou: requereria comparar e-mail atual com novo — mais lógica, mesma segurança

---

### 4. Validação do `id` no Path

**Decision**: Validar UUID com Zod `z.string().uuid()` no início do handler, antes de qualquer query ao banco.

**Rationale**: IDs inválidos (não-uuid) devem retornar 400 imediatamente sem hit no banco. O parâmetro chega como `string` do `params`, então a validação Zod é a fronteira correta.

**Alternatives considered**:
- Deixar o banco rejeitar o UUID inválido: retornaria 500 (erro de banco), não 400

---

### 5. Semântica PUT (atualização completa)

**Decision**: Exigir todos os campos editáveis no body (`name` obrigatório; `email`, `phone`, `preferences` obrigatórios com `null` aceitável). Campos omitidos retornam 400.

**Rationale**: A spec define comportamento PUT completo (não PATCH). A recepcionista envia o estado desejado completo; campos omitidos são erro de chamada, não silenciosamente ignorados. O dialog de UI é pré-preenchido com os dados atuais, então omitir campos é improvável no fluxo normal.

**Alternatives considered**:
- PATCH (atualização parcial): mais flexível, mas a spec explicita PUT completo; PATCH seria feature separada
- Tratar campos omitidos como "manter valor atual": obscurece a semântica e requer fetch antes do update

---

### 6. UI: Dialog de Edição

**Decision**: Criar `EditCustomerDialog` em `features/customers/components/edit-customer-dialog.tsx`, reutilizando os mesmos componentes shadcn/ui (`Dialog`, `Input`, `Button`, `Label`) e o mesmo schema Zod do formulário de criação. O dialog recebe o objeto `Customer` como prop e pré-preenche os campos.

**Rationale**: Padrão estabelecido pela feature #10 (`NewCustomerDialog`). Reusar o design evita inconsistência visual e reduz código.

**Alternatives considered**:
- Componente unificado Create/Edit com modo como prop: economizaria linhas mas adicionaria lógica condicional e prop drilling — dois componentes simples é mais claro
- Página dedicada `/clientes/[id]/editar`: navegação desnecessária para um formulário simples

---

### 7. Hook `useUpdateCustomer`

**Decision**: `useMutation` com `fetch('PUT', /api/customers/${id})` + `queryClient.invalidateQueries({ queryKey: ['customers'] })` no `onSuccess`.

**Rationale**: Mesmo padrão do `useCreateCustomer` (feature #10). Invalida o cache da listagem automaticamente.

**Alternatives considered**:
- Optimistic update: complexidade desnecessária para salões com baixo volume concurrent
