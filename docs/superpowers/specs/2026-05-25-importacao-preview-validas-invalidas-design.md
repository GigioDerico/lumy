# Ajuste no preview de importacao: resumo e abas de validacao

Data: 2026-05-25

## Objetivo

Depois que o usuario seleciona e valida um arquivo de importacao, o preview deve mostrar um resumo claro das linhas validas e nao validas. O usuario deve conseguir alternar entre listas separadas para investigar erros sem perder visao geral do arquivo.

## Escopo

- Alterar apenas a experiencia visual do preview em `features/imports/components/import-preview.tsx`.
- Reusar os dados ja retornados por `ImportSessionDetail`: `rows`, `summary`, `error_count`, `warning_count` e `status`.
- Nao alterar schema, rotas, validadores, normalizadores ou confirmacao de importacao.
- Manter a regra atual: importacao com erros nao pode ser confirmada.

## Design aprovado

Usar layout com resumo no topo e abas abaixo.

### Resumo

Mostrar quatro cards no topo:

- Total de linhas.
- Linhas validas.
- Linhas nao validas.
- Avisos.

Os totais devem ser calculados a partir de `session.rows`, para refletir exatamente o que o usuario pode abrir nas abas. As cores devem destacar sucesso para validas, erro para nao validas e alerta para avisos, sem depender apenas de cor para comunicar estado.

### Abas

Mostrar abas com contagem:

- `Nao validas (N)`, priorizada e selecionada por padrao quando houver erro.
- `Validas (N)`, selecionada por padrao quando nao houver erro.
- `Avisos (N)`, exibida quando houver linhas com status `warning`.

Cada aba lista somente suas linhas:

- Nao validas: `row.status === "error"`.
- Validas: `row.status === "valid"`.
- Avisos: `row.status === "warning"`.

Linhas com outros status de pos-confirmacao (`created`, `updated`, `ignored`) nao entram neste ajuste de preview validado, mas devem continuar sem quebrar a tela caso aparecam.

### Card de linha

Cada linha deve aparecer como card responsivo com:

- Nome da aba/planilha e numero da linha.
- Status em texto.
- Mensagens de erro ou aviso, quando houver.
- Payload normalizado em bloco recolhivel para conferencia detalhada.

No mobile, os cards ficam em coluna unica. Em tablet/desktop, a lista continua escaneavel, sem tabela tradicional obrigatoria. Todos botoes/abas devem ter alvo minimo de 44px.

## Estados

- Com erros: aba `Nao validas` abre primeiro; botao de confirmar continua desabilitado.
- Sem erros e com validas: aba `Validas` abre primeiro; confirmar fica disponivel se status permitir.
- Sem linhas na aba selecionada: mostrar mensagem vazia curta.
- Confirmado: manter estado atual do botao `Importacao confirmada`.

## Testes

- Teste unitario/helper para particionar linhas em `valid`, `invalid` e `warning`, e escolher aba inicial correta.
- `npx tsc --noEmit`.
- Lint escopado no componente/teste alterado.

## Responsividade

Validar visualmente ou por estrutura de classes:

- Mobile 320px: resumo em uma coluna, abas sem overflow horizontal, cards de linha em coluna.
- Tablet 768px: resumo pode ir para duas colunas, cards mantem leitura.
- Desktop 1024px+: resumo usa quatro colunas, listas seguem largura do container.
- Touch targets de abas e botoes com `min-h-11`.
