# Design: Importacao de dados

Data: 2026-04-29  
Status: aprovado para planejamento  
Modulo: Administracao  
Publico: administradores de salao

## Objetivo

Criar uma interface segura para importar dados iniciais ou de migracao no Lumy, usando CSV ou Excel, sempre vinculando os registros ao salao do usuario autenticado.

A primeira versao importa:

- Clientes
- Categorias
- Servicos
- Pacotes

Produtos ficam fora da V1, pois o modulo de produtos ainda nao existe no sistema atual.

## Decisoes aprovadas

- A tela fica em `Administracao > Importar dados`.
- Apenas usuarios `admin` podem acessar e executar imports.
- O template principal e um Excel unico com abas.
- O upload aceita Excel com abas e CSV por tipo de dado.
- A importacao usa duas etapas: validar e gerar previa antes de gravar.
- O usuario escolhe regra de duplicados no upload: `bloquear`, `ignorar` ou `atualizar`.
- A regra padrao de duplicados e `bloquear`.
- O sistema mantem historico simples de imports.
- Pacotes referenciam servicos por nome, separados por `;`.
- Servicos referenciam categoria por nome.

## Arquitetura

O fluxo usa sessoes de importacao.

1. Usuario baixa o modelo Excel.
2. Usuario envia arquivo e escolhe regra de duplicados.
3. API cria uma sessao ligada a `salon_id` e `user_id`.
4. Servidor parseia e valida o arquivo.
5. UI mostra previa com contagens, erros, avisos e linhas normalizadas.
6. Usuario confirma.
7. API grava os dados no salao do usuario autenticado.
8. Historico registra resultado.

Endpoints propostos:

- `GET /api/imports/template`
- `POST /api/imports/sessions`
- `GET /api/imports/sessions/[id]`
- `POST /api/imports/sessions/[id]/confirm`
- `GET /api/imports/history`

## Modelo de dados

### `import_sessions`

Registra uma execucao de importacao.

Campos principais:

- `id`
- `salon_id`
- `created_by`
- `file_name`
- `file_type`
- `duplicate_strategy`
- `status`
- `summary`
- `created_count`
- `updated_count`
- `ignored_count`
- `error_count`
- `warning_count`
- `created_at`
- `confirmed_at`

Status esperados:

- `uploaded`
- `validated`
- `failed_validation`
- `confirmed`
- `failed_confirm`

### `import_session_rows`

Registra cada linha parseada.

Campos principais:

- `id`
- `session_id`
- `entity_type`
- `sheet_name`
- `row_number`
- `status`
- `payload`
- `normalized_payload`
- `messages`

Status esperados:

- `valid`
- `warning`
- `error`
- `ignored`
- `created`
- `updated`

## Regras multi-tenant

O arquivo nunca define o salao.

A API deve:

- obter `salon_id` a partir do perfil autenticado;
- ignorar qualquer coluna parecida com `salon_id`, `salao`, `unidade` ou equivalente;
- filtrar todas as consultas de duplicidade por `profile.salon_id`;
- criar todos os registros com `profile.salon_id`;
- permitir leitura/confirmacao da sessao somente quando `session.salon_id` for igual ao `profile.salon_id`;
- negar acesso para nao-admin.

## Template Excel

O template tem abas:

- `Instrucoes`
- `Clientes`
- `Categorias`
- `Servicos`
- `Pacotes`

### Clientes

Colunas:

- `nome`
- `email`
- `telefone`
- `observacoes`

Obrigatorio:

- `nome`

Duplicidade:

- primeiro por `email`, quando preenchido;
- depois por `telefone`, quando preenchido;
- nome igual ou parecido sem email/telefone gera aviso, nao bloqueio automatico.

### Categorias

Colunas:

- `nome`
- `descricao`
- `cor`
- `icone`
- `ativo`

Obrigatorio:

- `nome`

Duplicidade:

- `nome` no mesmo salao.

Padroes:

- `ativo`: `true`
- `cor`: cor padrao do catalogo, se vazio
- `icone`: icone padrao do catalogo, se vazio

### Servicos

Colunas:

- `nome`
- `descricao`
- `preco`
- `duracao_minutos`
- `comissao_percentual`
- `categoria_nome`
- `ativo`

Obrigatorio:

- `nome`
- `preco`
- `duracao_minutos`
- `comissao_percentual`

Relacionamento:

- `categoria_nome` busca categoria no mesmo salao.
- Se a categoria estiver na aba `Categorias` do mesmo arquivo, ela e criada antes e vinculada.
- Campo vazio deixa o servico sem categoria.

Duplicidade:

- `nome` no mesmo salao.

### Pacotes

Colunas:

- `nome`
- `descricao`
- `servicos_nomes`
- `desconto_percentual`
- `preco`
- `duracao_minutos`
- `ativo`

Obrigatorio:

- `nome`
- `servicos_nomes`
- `preco`

Relacionamento:

- `servicos_nomes` usa nomes separados por `;`.
- Todos os servicos precisam existir no salao ou estar na aba `Servicos` da mesma sessao.
- Se algum servico nao existir, a linha do pacote vira erro bloqueante.

Duplicidade:

- `nome` no mesmo salao.

## Regras de duplicados

O usuario escolhe uma estrategia por upload:

- `bloquear`: duplicados viram erro bloqueante.
- `ignorar`: duplicados nao sao gravados e entram no resumo como ignorados.
- `atualizar`: duplicados atualizam campos permitidos no registro existente.

Campos de relacionamento nunca podem ligar dados fora do salao atual.

## UI/UX

Tela: `Administracao > Importar dados`.

Estrutura:

- Cabecalho com titulo `Importar dados`, subtitulo e botao `Baixar modelo Excel`.
- Card de upload com dropzone, formatos aceitos e regra de duplicados.
- Card lateral com etapas: baixar modelo, preencher, enviar, revisar previa e confirmar.
- Secao de previa apos upload, com contagens por entidade, erros, avisos e linhas afetadas.
- Botao `Confirmar importacao` desabilitado quando houver erro bloqueante.
- Historico simples abaixo ou em aba secundaria.

Historico mostra:

- data;
- usuario;
- arquivo;
- status;
- criados;
- atualizados;
- ignorados;
- erros.

Estados:

- vazio: orienta baixar modelo;
- validando: loader/progresso;
- validado com erros: lista por aba, linha, campo e motivo;
- pronto para confirmar: resumo e botao habilitado;
- sucesso: resumo final e historico atualizado;
- falha tecnica: mensagem curta e acao para tentar novamente.

## Responsividade

Aplicar o guia `lumy-design-system/project/RESPONSIVIDADE.md`.

Gate obrigatorio:

- Mobile 320px validado.
- Tablet 768px validado.
- Desktop 1024px+ validado.
- Menu acessivel em mobile.
- Touch targets com pelo menos 44x44px.
- Sem overflow horizontal.
- Historico e previa viram cards no mobile, nao tabela horizontal.

Layout:

- Mobile: cards empilhados, botoes full width, historico em cards.
- Tablet: cards em duas colunas quando houver espaco.
- Desktop: painel principal com painel lateral.

## Erros e avisos

Erros bloqueantes:

- campo obrigatorio vazio;
- preco invalido;
- duracao invalida;
- comissao fora de 0 a 100;
- email invalido;
- servico de pacote inexistente;
- categoria referenciada invalida quando nao puder ser resolvida;
- duplicado com estrategia `bloquear`;
- usuario sem permissao admin;
- sessao de outro salao.

Avisos:

- cliente com nome parecido;
- telefone ausente;
- categoria vazia em servico;
- linha ignorada por duplicado com estrategia `ignorar`;
- campo opcional vazio que recebeu valor padrao.

Cada mensagem deve conter:

- aba;
- linha;
- campo;
- motivo;
- severidade.

## Seguranca

- Acesso restrito a `admin`.
- Parse do arquivo no servidor.
- Validacao com schema por entidade.
- Limite de tamanho e numero de linhas por arquivo.
- Formula de Excel nao deve ser executada nem aceita como valor confiavel.
- Valores devem ser normalizados antes de persistir.
- Confirmacao deve ser idempotente: sessao ja confirmada nao grava de novo.
- Historico deve registrar usuario, arquivo, contagens, status e timestamp.

## Testes

Testes unitarios:

- parser Excel com abas;
- parser CSV por tipo;
- normalizacao de moeda, porcentagem, booleano e telefone;
- validacao de cada entidade;
- resolucao de categorias e servicos por nome;
- estrategias de duplicidade.

Testes de API:

- admin cria sessao;
- nao-admin recebe `403`;
- sessao pertence ao salao do usuario;
- admin de salao A nao acessa sessao do salao B;
- confirmacao grava com `salon_id` do perfil;
- confirmacao bloqueia sessao com erros;
- confirmacao idempotente.

Validacao responsiva:

- 320px;
- 768px;
- 1024px+;
- sem overflow horizontal;
- botoes e controles com 44x44px ou mais;
- previa/historico como cards no mobile.

## Fora de escopo V1

- Produtos.
- Rollback/desfazer importacao.
- Job assincromo com fila.
- Importacao agendada.
- Permissoes granulares alem de `admin`.
