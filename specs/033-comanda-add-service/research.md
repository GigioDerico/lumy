# Research: Lançar Serviço na Comanda (033)

## Decisão 1: Formato de preço na API vs banco

**Decision**: API aceita e retorna `price` em reais (float, ex.: `150.00`); banco armazena em centavos (integer). Conversão feita no Route Handler: entrada `Math.round(price * 100)`, saída `/ 100`.

**Rationale**: O endpoint existente `GET /api/commands/open` já segue esse padrão (`row.total_amount / 100`). Manter consistência evita surpresas para consumidores da API.

**Alternatives considered**: Aceitar centavos na API — rejeitado porque o contrato da spec usa reais (`"price": 150.00`) e clientes mobile esperariam reais.

---

## Decisão 2: Route Handler vs Server Action

**Decision**: Route Handler (`app/api/commands/add-service/route.ts`).

**Rationale**: Este endpoint é consumido por clientes mobile via REST. Server Actions requerem o contexto de renderização do Next.js e não são acessíveis por clientes externos. A Constitution permite Route Handlers para "endpoints que exigem cabeçalhos HTTP específicos" — exatamente esse caso.

**Alternatives considered**: Server Action — rejeitado; clientes mobile não têm como invocar Server Actions diretamente.

---

## Decisão 3: Find-or-create comanda (atomicidade)

**Decision**: Queries sequenciais com Supabase client (SELECT → INSERT se não encontrado → INSERT item → UPDATE total). Não usar RPC.

**Rationale**: O volume de tráfego de um salão (dezenas de requisições por hora, não milhares) torna a janela de race condition desprezível. Todas as rotas existentes no projeto usam queries sequenciais sem RPCs. Manter o padrão reduz complexidade.

**Alternatives considered**: Postgres RPC com transação — rejeitado para MVP; adiciona uma migration e um ponto de falha adicional (manutenção de função PL/pgSQL). Pode ser adotado se race conditions forem relatadas em produção.

**Known limitation**: Se dois profissionais enviarem simultaneamente o primeiro serviço para o mesmo cliente (ambos encontrando "nenhuma comanda aberta"), duas comandas podem ser criadas. Probabilidade muito baixa em contexto de salão.

---

## Decisão 4: Log de auditoria financeira

**Decision**: Criar tabela `financial_audit_log` com INSERT síncrono no Route Handler após a operação principal ser concluída com sucesso.

**Rationale**: Constitution é explícita: "Toda mutação financeira DEVE gerar log de auditoria imutável com user_id, salon_id, timestamp e valor anterior/posterior." Esta é a primeira mutation financeira implementada — criamos a infraestrutura aqui.

**Alternatives considered**:
- PostgreSQL trigger — rejeitado porque trigger não tem acesso ao `user_id` da sessão autenticada sem configurar `SET LOCAL` no nível de conexão (complexidade desnecessária).
- Defer para feature separada — rejeitado; Constitution não permite exceções sem justificativa técnica documentada em PR.

---

## Decisão 5: employee_id no item

**Decision**: `employee_id` do item é o UUID interno do profissional autenticado, obtido via `SELECT id FROM employees WHERE user_id = user.id AND salon_id = profile.salon_id`. Para `admin` e `receptionist` (que podem não ter registro na tabela `employees`), `employee_id` fica `null`.

**Rationale**: O item precisa registrar o responsável. Para papéis que não são funcionários técnicos, null é aceitável (receptionist lançando serviço de balcão).

**Alternatives considered**: Exigir employee_id no request — rejeitado; adiciona fricção desnecessária e poderia permitir spoofing de autoria.
