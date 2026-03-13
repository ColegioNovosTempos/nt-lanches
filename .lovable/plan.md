

## Plano: Corrigir período travado + recalcular no momento do scan

### Problema confirmado nos dados
A retirada de hoje (13/03) às 08:10 BRT foi gravada com `period: "afternoon"` em vez de `"morning"`. O `currentPeriod` estava travado porque usa `useMemo` que só recalcula quando `settings` muda — nunca com o passar do tempo.

### Correções em `src/pages/Scanner.tsx`

1. **Substituir `useMemo` por `useState` + `useEffect` com intervalo de 60s**
   - Garante que o período atualiza automaticamente quando o relógio passa de manhã para tarde

2. **Recalcular período no exato momento da validação**
   - Dentro de `validateWithdrawal`, chamar `getCurrentPeriod(settings)` diretamente em vez de usar o state
   - Isso garante que mesmo se o intervalo não disparou ainda, a validação usa o período correto

3. **Corrigir o registro da retirada**
   - Em `handleConfirmWithdrawal`, usar `getCurrentPeriod(settings)` em vez de `currentPeriod` do state para gravar o período correto no banco

### Correção de dados existentes
- Executar uma query no Supabase para corrigir a retirada de hoje que foi gravada com período errado (de `afternoon` para `morning`)

### Resumo das mudanças
- 1 arquivo editado: `src/pages/Scanner.tsx`
- 1 migration SQL para corrigir o dado errado de hoje

