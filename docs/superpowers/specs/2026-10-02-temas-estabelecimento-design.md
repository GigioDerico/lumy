# Temas por estabelecimento

## Objetivo aprovado

Permitir que salões de beleza e barbearias usem o Lumy com uma identidade
visual adequada ao estabelecimento. O administrador geral escolhe o tipo
e o tema ao criar uma empresa e pode alterá-los na edição. O tema alcança
o painel da empresa, o acesso profissional e o agendamento público.
Empresas existentes conservam a aparência atual.

## Decisões de produto

- Tipo: Salão de beleza (`salon`), Barbearia (`barbershop`) ou Ambos (`mixed`).
- Tema: Lumy Salão (`salon`) ou Lumy Barbearia (`barbershop`).
- Tipo e tema são independentes: o tipo sugere o tema, mas permite escolha manual.
- Na criação, selecionar Barbearia sugere Lumy Barbearia; Salão ou Ambos
  sugere Lumy Salão. Uma escolha manual posterior de tema prevalece.
- Na edição, alterar o tipo conserva o tema salvo até uma escolha explícita.
- O seletor apresenta nome, amostras de cores e uma pequena prévia de
  cartão com botão e texto. Cor não será a única indicação de seleção.
- O administrador geral altera essas opções em `/admin/empresas/[id]`.
- Textos compartilhados de cadastro, perfil e operação usam
  “Estabelecimento”, “Empresa”, “Equipe” e “Profissionais” conforme o contexto.
  Termos específicos de serviços e dados informados pelos usuários são preservados.
- Login sem empresa identificada e painel geral usam a identidade institucional
  atual. O painel geral pode mostrar a prévia de outro tema sem mudar sua própria paleta.

## Paletas iniciais

| Papel | Lumy Salão | Lumy Barbearia |
|---|---|---|
| Cor principal | `#6F2D5C` | `#155E63` |
| Principal em hover | `#5A234A` | `#10494D` |
| Superfície de destaque | `#F7EFF3` | `#EAF4F3` |
| Fundo | `#FAF7F5` | `#F5F7F7` |
| Cartões | `#FFFFFF` | `#FFFFFF` |
| Texto principal | `#1F2937` | `#20272B` |
| Texto secundário | `#667085` | `#59666B` |
| Borda | `#E7E1DC` | `#DCE4E4` |
| Acento decorativo | `#E96A8D` | `#B38A50` |

Botões principais usam texto branco. O acento decorativo não é usado
como texto pequeno sem contraste suficiente. Sucesso, aviso, erro e
informação mantêm seus significados. Contraste mínimo: 4,5:1 para texto
normal e 3:1 para texto grande e controles.

## Arquitetura

### Persistência e autorização

Adicionar `business_type` e `visual_theme` à tabela `public.salons`,
ambos obrigatórios, com valores padrão `salon` e restrições dos valores
permitidos. Não alterar identificadores ou nomes internos existentes.

A criação grava tipo e tema na mesma transação que cria empresa e perfil,
estendendo o RPC usado por `createSalonWithAdmin`. Preservar a assinatura
atual para os consumidores existentes por meio de uma função de compatibilidade
ou de uma função nova explicitamente nomeada. O novo caminho continua restrito
ao service role e exige verificação de administrador geral na ação.

A edição valida os dois enums no servidor e verifica `isPlatformAdmin()`.
Ela obtém a empresa pelo ID validado, confirma a atualização de uma linha
e invalida os caminhos afetados. Leitura usa o ID da empresa da sessão,
ou o ID da empresa já validada no agendamento público.

A permissão de atualizar dados comuns do salão não deve permitir que
usuários sem privilégio geral alterem esses dois campos pela Data API.
Verificar privilégios existentes e proteger as colunas com controle no
banco, sem remover a atualização de nome e demais configurações permitidas.

### Tema por empresa

Criar um catálogo tipado de temas e um componente que aplica um atributo
de tema a um contêiner. Definir as cores em variáveis CSS semânticas.
Os componentes usam `primary`, `background`, `card`, `foreground`,
`muted`, `border`, `ring` e tokens adicionais para gráficos e superfícies.

O tema é resolvido no servidor antes de renderizar, evitando a troca
visível de cores após o carregamento. O painel usa a empresa de
`getViewerContext()`; o acesso profissional usa a empresa da sessão
móvel. O agendamento inclui os campos públicos no resultado existente
de `public_get_salon` e na resposta de sua API.

Valores desconhecidos ou ausência de configuração recebem Lumy Salão.
Não aceitar CSS arbitrário, cores livres ou temas enviados pelo navegador
como fonte de autoridade para a configuração persistida.

### Superfícies fora do contêiner

Modais, menus e notificações que renderizam por portal devem receber os
mesmos tokens. Aplicar o tema ao destino correto do portal ou ao documento
da página da empresa, com limpeza na navegação, para impedir que o tema de
uma empresa persista no painel geral ou em outra empresa.

### Remoção de cores fixas

Migrar cores de identidade em componentes do painel, acesso profissional,
agendamento, gráficos e marca SVG para tokens. Não usar substituição cega
de cores de estados de negócio. Manter a aparência do tema Salão.
Há pelo menos 42 arquivos com cores da paleta atual escritas diretamente.
Inventariar variantes, hover, transparências, SVGs e cores de gráficos.

## Fluxos existentes afetados

- Nova empresa: schema, ação, RPC e formulário em `/admin/empresas/nova`.
- Edição: leitura de detalhes, ação de identidade e seletor em `/admin/empresas/[id]`.
- Painel: layout da empresa e componentes compartilhados.
- Profissionais: layout autenticado móvel e seus componentes.
- Agendamento público: RPC de leitura, tipos, API e wizard.
- Perfil: terminologia e identificação do tipo, mantendo o controle de preços já criado.

## Validação e aceite

1. Empresas existentes mantêm o tema Salão após a migração.
2. Criar uma barbearia salva tipo e tema; falhas não deixam empresa com
   uma identidade diferente da escolha exibida no formulário.
3. Editar tema atualiza painel, acesso profissional e agendamento após
   recarregar ou navegar; não depende de um novo login.
4. Um usuário de outra empresa não altera identidade; um administrador
   de salão também não altera os campos restritos pela Data API.
5. Tema e dados de uma empresa não contaminam outra empresa ou o painel geral.
6. Cards, botões, modais, menus, gráficos e SVGs usam a mesma paleta.
7. Validar 320px, 768px e 1024px+, sem overflow horizontal; seletores e
   controles com área de toque mínima de 44x44px, foco visível e nomes acessíveis.
8. Validar navegação por teclado e comportamento acessível do menu;
   tabelas aplicáveis apresentam cards no celular.
9. Verificar contraste das duas paletas, incluindo hover e foco.
10. Conferir tipos e lint dos arquivos alterados, persistência e isolamento
    no banco e os fluxos de criação, edição e agendamento em navegador.

## Entrega

Preparar uma migração única e código compatível com as empresas existentes.
Aplicar primeiro a migração no Supabase do Lumy; publicar o código depois.
Commit, merge e push da implementação serão tratados após sua validação.
