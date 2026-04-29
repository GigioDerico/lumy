# Data Model: Padrão de Popup de Detalhes e Edição nas Listas

**Feature**: 031-appointment-popup-edit | **Date**: 2026-04-23

## Entidades de UI

### ListItemViewModel

Representa os dados exibidos na linha e no popup de detalhes para cada módulo alvo.

| Entidade de domínio | Identificador | Campos exibidos |
|---|---|---|
| Cliente | `customer.id` (uuid) | nome, contato, total gasto, atendimentos, último atendimento |
| Funcionário | `employee.id` (number/public_id) | nome, contato, total serviços, total comissões, data criação |
| Serviço | `service.id` (number/public_id) | nome, descrição, preço, duração, comissão, categoria, status |
| Agendamento | `appointment.id` (uuid) | cliente, serviço, profissional, horário, status, notas |

### DetailPopupState

Estado de controle do popup em qualquer módulo:

| Campo | Tipo | Descrição |
|---|---|---|
| `isOpen` | boolean | popup aberto/fechado |
| `mode` | `"view" \| "edit"` | modo de visualização ou edição |
| `selectedId` | string \| number \| null | item atualmente selecionado |
| `canEdit` | boolean | permissão para habilitar edição |
| `showDiscardConfirm` | boolean | modal de confirmação para descartar alterações |

### EditDraftState<T>

Estrutura temporária de edição dentro do popup:

| Campo | Tipo | Descrição |
|---|---|---|
| `initial` | `T` | snapshot inicial ao entrar no popup/edição |
| `draft` | `T` | valores em edição no formulário |
| `isDirty` | boolean | diferença entre `draft` e `initial` |
| `isSaving` | boolean | estado de mutação |
| `error` | string \| null | feedback de erro da tentativa de salvar |

## Regras de Estado

1. `closed -> view`: ocorre ao clicar em uma linha da lista.
2. `view -> edit`: ocorre ao clicar em `Editar` quando `canEdit=true`.
3. `edit -> view` (cancelar): restaura `draft` para `initial` sem chamada de API.
4. `edit -> closed` (salvar): após update com sucesso, fecha popup e refaz query da lista.
5. `edit -> discard-confirm`: ao tentar fechar com `isDirty=true`.
6. `discard-confirm -> closed`: descartar alterações e fechar.
7. `discard-confirm -> edit`: manter popup aberto para continuar edição.

## Regras de Validação e Permissão

- Campos editáveis por popup devem ser estritamente os mesmos já suportados no módulo atual.
- Usuário sem permissão de edição:
  - pode abrir popup em modo leitura;
  - vê ação `Editar` desabilitada com mensagem explicativa.
- Erros de validação/autorização vindos da API não fecham popup e devem manter contexto para correção.

## Dependências de Dados

- Não há alterações de schema/migration.
- Persistência continua via endpoints existentes:
  - `PUT /api/customers/:id`
  - `PUT /api/employees/:id`
  - `PUT /api/services/:id`
  - `PUT /api/appointments/:id`
- Refetch da lista deve acontecer após sucesso de salvar em cada módulo.
