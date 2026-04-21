# Research: Criar Cliente

**Branch**: `008-create-customer` | **Date**: 2026-04-21

## Decisões Técnicas

---

### 1. Verificação de Unicidade de E-mail

**Decision**: Usar `adminClient.from('customers').select('id').eq('salon_id', salonId).eq('email', email).maybeSingle()` antes do INSERT para checar duplicata.

**Rationale**: PostgREST não expõe erros de constraint UNIQUE com código distinto que permita distinguir de outros erros 23505. Verificar explicitamente antes do INSERT torna o código mais legível e o erro 409 mais confiável. A janela de race condition é aceitável (salões têm baixo volume de cadastros simultâneos).

**Alternatives considered**:
- Capturar erro de constraint do Postgres (`error.code === '23505'`): funciona mas requer `UNIQUE INDEX` na tabela + parsing de mensagem de erro para identificar o campo
- Transação com INSERT...ON CONFLICT: mais robusto mas exige RPC, overengineering para este caso

---

### 2. Validação do Telefone

**Decision**: Validar com regex `^\(?[1-9]{2}\)?\s?[2-9]\d{3,4}-?\d{4}$` via Zod `.regex()`.

**Rationale**: Captura os formatos mais comuns no Brasil: `(11) 98888-7777`, `11988887777`, `(11)98888-7777`. Não é exaustivo mas cobre o input esperado de uma recepcionista.

**Alternatives considered**:
- Validação de dígitos apenas (sem regex): muito permissivo, aceita números inválidos
- Biblioteca `libphonenumber-js`: overhead desnecessário para um regex simples

---

### 3. Método HTTP e Rota

**Decision**: `POST /api/customers` — adicionar handler `POST` no Route Handler existente `app/api/customers/route.ts`.

**Rationale**: A feature #9 (GET /api/customers) já criou o arquivo `route.ts`. Next.js App Router suporta múltiplos handlers no mesmo arquivo (GET + POST). Adicionar `export async function POST()` no mesmo arquivo é o padrão correto, sem criar novo arquivo.

**Alternatives considered**:
- Rota separada `/api/customers/create`: não é REST; POST na coleção é o padrão correto

---

### 4. Mutation no Cliente (UI)

**Decision**: Usar `useMutation` do TanStack Query + `queryClient.invalidateQueries({ queryKey: ['customers'] })` após sucesso para atualizar a lista.

**Rationale**: Padrão do projeto para mutações client-side. Invalida o cache da listagem automaticamente sem recarregar a página.

**Alternatives considered**:
- Server Action: constitution §I prefere Server Actions para mutações, mas este endpoint já é um Route Handler (GET). Manter consistência adicionando POST no mesmo Route Handler é mais simples que dividir entre SA e RH.

---

### 5. UI de Criação de Cliente

**Decision**: Modal/drawer com formulário `react-hook-form` + Zod resolver, acionado por botão "Novo cliente" na página `/clientes`.

**Rationale**: Padrão do design system Lumy para formulários de criação. Não navega para outra página — mantém o usuário na lista. Constitution §III exige react-hook-form + zod para formulários.

**Alternatives considered**:
- Página dedicada `/clientes/novo`: navegação desnecessária para um formulário simples de 4 campos
- Inline form na lista: complexidade de layout sem benefício UX

---

### 6. Tokens Visuais Lumy para o Formulário

**Decision**: Usar `Dialog` do shadcn/ui (Radix Dialog) com campos `Input` e `Textarea` para notes. Botão primário `bg-primary text-primary-foreground rounded-xl px-4 py-2`.

**Alternatives considered**: N/A — design system estabelecido
