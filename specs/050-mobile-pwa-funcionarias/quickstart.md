# Quickstart — Smoke Test Mobile PWA

Roteiro mínimo para validar o app de ponta a ponta após implementação. Execute em **iOS Safari** e **Chrome Android**.

## Pré-requisitos
- Funcionária de teste com `employees.user_id` populado
- Pelo menos 1 cliente, 1 serviço e 1 agendamento confirmado para hoje
- Dispositivo real ou DevTools com viewport mobile

---

## 1. Instalação como PWA
1. Abrir `https://<host>/mobile` no navegador
2. **iOS**: Compartilhar → "Adicionar à Tela de Início" — confirmar ícone Lumy nítido
3. **Android**: aceitar prompt "Adicionar Lumy à tela inicial" OU menu ⋮ → "Instalar app"
4. Abrir pelo ícone — app abre em modo standalone (sem barra do navegador), em `/mobile`

✅ **Esperado**: ícone correto, splash com cor `#6F2D5C`, abertura direta em `/mobile`.

## 2. Login
1. Em estado deslogado, ir para `/mobile`
2. Redireciona para `/mobile/login`
3. Inserir credenciais da funcionária
4. Sucesso → redireciona para `/mobile/comandas`

✅ **Esperado**: sessão persiste após fechar e reabrir o app.

## 3. Comandas — lista
1. Verificar 3 KPIs no topo (Abertas / Em atendimento / R$ em aberto)
2. Verificar lista com cards
3. Tocar chip "Em atendimento" → lista filtra
4. Tocar em um card → vai para o detalhe

✅ **Esperado**: filtros instantâneos, sem flash de carregamento; cards com avatar de iniciais e barra de progresso.

## 4. Comanda — detalhe e adicionar serviço
1. No detalhe, tocar "+ Adicionar serviço"
2. Sheet abre com busca + categorias (Promoções, Mais realizados)
3. Selecionar 1 serviço → Sheet fecha → item aparece na lista
4. Marcar item como "Realizado" → progresso atualiza

✅ **Esperado**: Sheet desliza de baixo; CTA fica fixo na base; sem layout shift.

## 5. Nova comanda
1. Voltar para lista, tocar "+ Nova"
2. Preencher cliente (autocomplete), 1 serviço, profissional default = funcionária logada
3. Confirmar → comanda aparece em "Aguardando" na lista

✅ **Esperado**: validação inline em campos vazios; não cria duplicada se duplo-clique.

## 6. Agenda
1. Bottom nav → Agenda
2. Verifica data atual no topo + lista cronológica
3. Tocar `<` → vai para ontem; voltar a hoje com `>` ou botão "Hoje"
4. Em um agendamento confirmado sem comanda, tocar "Criar Comanda" → vai para o detalhe da comanda recém-criada

✅ **Esperado**: swipe horizontal navega entre dias; status com cores corretas (Confirmado/Pendente).

## 7. Ganhos
1. Bottom nav → Ganhos
2. Default = "Por semana"; verifica total destacado, mini-gráfico, 3 KPIs
3. Trocar para "Por mês" → dados recarregam
4. Expandir um dia → vê lista de serviços feitos naquele dia

✅ **Esperado**: período correto (Seg–Dom da semana atual em SP); valores batem com o admin.

## 8. Perfil & logout
1. Bottom nav → Perfil
2. Verifica nome, função, email, telefone
3. Tocar "Sair da conta" → confirmação → sessão encerra → redireciona para `/mobile/login`

## 9. Offline
1. Estando logada e em `/mobile/comandas`, ativar modo avião
2. Recarregar a página → app carrega da cache, banner "Sem conexão" aparece
3. Tentar criar nova comanda → erro claro "Sem conexão. Tente novamente."
4. Reativar internet → banner some; ações voltam a funcionar

## 10. Lighthouse mobile
Rodar Lighthouse em modo mobile na rota `/mobile/comandas` autenticada:

| Métrica | Mínimo |
|---|---|
| PWA | 90 |
| Performance | 80 |
| Accessibility | 95 |
| Best Practices | 95 |

## 11. Auditoria de role
1. Logar com usuário `cliente_final` em `/mobile/login`
2. Esperado: erro "Este app é exclusivo para profissionais" e botão "Sair"
3. Tentar acessar diretamente `/mobile/comandas` com sessão de cliente: redirect para `/mobile/login?reason=unauthorized`

---

## Critério de aprovação
Smoke test passa quando **todos os 11 blocos** completam sem erro no iOS Safari **e** Chrome Android.
