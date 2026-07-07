## Plano: destravar o sistema e deixar o histórico leve

### Problema provável
A tela de Histórico está carregando milhares de registros e renderizando todos de uma vez na tabela. Além disso, cada linha tem animação individual com delay progressivo (`index * 0.05`). Com 5.000+ linhas, isso gera centenas de segundos de animações agendadas e deixa o navegador sem resposta, impedindo clicar ou digitar.

### Correções

1. **Limitar renderização da tabela**
   - Mostrar somente um lote inicial de registros na tela, por exemplo 100.
   - Adicionar botão **Carregar mais** para exibir mais registros sob demanda.
   - Manter os totais e a exportação usando todos os dados filtrados, sem perder nenhum registro.

2. **Remover animação por linha da tabela**
   - Trocar `motion.tr` por linha normal da tabela.
   - Remover o `delay` por índice, que é o principal causador do congelamento com muitos registros.

3. **Otimizar filtros do Histórico**
   - Evitar reprocessamento pesado a cada tecla quando há muitos registros.
   - Resetar a paginação visual para o início quando filtros mudarem.

4. **Proteger exportação**
   - Manter a exportação buscando direto do Supabase, como foi ajustado antes, para garantir que o relatório de junho/Contagem saia completo.
   - Mostrar estado de carregamento nos botões de exportação para evitar cliques repetidos.

### Arquivos a alterar
- `src/pages/History.tsx`
- `src/components/WithdrawalTable.tsx`

### Resultado esperado
- A tela volta a responder a cliques e digitação.
- O Histórico não trava mesmo com milhares de retiradas.
- O relatório continua exportando todos os dados filtrados do banco, incluindo o mês 6 de Contagem completo.