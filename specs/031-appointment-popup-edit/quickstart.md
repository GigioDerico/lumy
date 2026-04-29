# Quickstart: Padrão de Popup de Detalhes e Edição nas Listas

**Feature**: 031-appointment-popup-edit | **Date**: 2026-04-23

## Pré-requisitos

1. Aplicação rodando localmente (`npm run dev`).
2. Usuário autenticado com acesso ao dashboard.
3. Dados de exemplo existentes em clientes, funcionários, serviços e agendamentos.

## Cenários de Validação

### 1) Abrir popup por clique na linha

Em cada rota:
- `/clientes`
- `/funcionarios`
- `/services`
- `/agenda`

Passos:
1. Clique em uma linha da lista.
2. Confirme abertura do popup com detalhes do item selecionado.

Esperado:
- Popup abre em modo leitura.
- Dados correspondem exatamente ao item clicado.

### 2) Entrar em edição e salvar

Passos:
1. Com popup aberto, clique em `Editar`.
2. Altere campos permitidos do módulo.
3. Clique em `Salvar`.

Esperado:
- Requisição de update do módulo é disparada.
- Popup fecha após sucesso.
- Lista é recarregada e exibe dados atualizados.

### 3) Cancelar edição sem salvar

Passos:
1. Abra popup e entre em edição.
2. Altere algum campo.
3. Clique em `Cancelar`.

Esperado:
- Nenhuma alteração é persistida.
- Dados permanecem com valores originais.

### 4) Confirmar descarte ao fechar com alterações pendentes

Passos:
1. Abra popup e altere um campo sem salvar.
2. Tente fechar via `X`, `ESC` ou clique fora.

Esperado:
- Exibe confirmação de descarte.
- Se confirmar descarte, fecha popup sem persistir.
- Se cancelar descarte, mantém popup aberto em edição.

### 5) Usuário sem permissão de edição

Passos:
1. Acesse com perfil sem permissão de update no módulo.
2. Abra popup de uma linha.

Esperado:
- Popup abre normalmente em leitura.
- Ação `Editar` aparece desabilitada com mensagem de permissão insuficiente.

### 6) Erro de backend ao salvar

Passos:
1. Force payload inválido ou cenário de erro conhecido do endpoint.
2. Tente salvar no popup.

Esperado:
- Popup permanece aberto.
- Erro aparece de forma visível no contexto da edição.
- Usuário pode corrigir e tentar novamente.
