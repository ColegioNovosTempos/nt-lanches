
## Problema

Ao exportar o relatório de junho de Contagem, só aparecem registros a partir do dia 17 — mas o banco tem os 20 dias úteis completos (verificado: 1.548 retiradas em junho/Contagem, distribuídas de 01/06 a 30/06).

### Causa raiz

O `useWithdrawals` carrega **todos os 5.816 registros de Contagem** em memória, paginando de 1.000 em 1.000, e o `History.tsx` filtra em memória. Dois problemas nesse fluxo:

1. **Ordenação instável na paginação** — `range()` + `order('date', desc)` sem desempate por `id`. Como existem múltiplas retiradas no mesmo instante, o Postgres pode reordenar entre requisições, fazendo com que linhas na fronteira das páginas sejam **puladas ou duplicadas**. Isso explica exatamente o sintoma: os registros mais antigos (páginas 5–6) são os que somem.
2. **Realtime dispara refetch no meio de outro refetch** — se o canal recebe um evento durante a paginação, um segundo `fetchWithdrawals` roda em paralelo, e o `setWithdrawals` do que terminar por último sobrescreve o outro (podendo ser um fetch incompleto).

## Correções

**1. `src/hooks/useWithdrawals.ts` — paginação estável + refetch serializado**
- Adicionar segundo critério de ordenação (`id`) para tornar a paginação determinística: `.order('date', { ascending: false }).order('id', { ascending: false })`.
- Usar uma `ref` (`isFetchingRef` + `pendingRefetchRef`) para evitar refetchs concorrentes: se um refetch chegar via realtime enquanto outro roda, marca "pendente" e roda ao terminar — assim `setWithdrawals` nunca é chamado com dados parciais de uma corrida perdida.
- Se algum `range()` retornar erro, **abortar sem chamar `setWithdrawals`** (hoje faz `setLoading(false)` e mantém o estado antigo, mas se o erro for na página 1 zeraria — proteger explicitamente).

**2. `src/pages/History.tsx` — exportação busca dados frescos do servidor**
- Nos handlers `handleExportPDF` / `handleExportExcel`, em vez de exportar `filteredWithdrawals` (dependente do estado local), fazer uma query direta ao Supabase aplicando os mesmos filtros server-side (`unit`, `date >= from`, `date <= to`, `meal_type`, `period`, `is_manual`, busca por nome/matrícula, departamento via join).
- Paginar essa query também com o desempate por `id` até esgotar.
- Mostrar um toast "Preparando relatório..." enquanto busca, e só então gerar o PDF/Excel.
- Isso garante que o relatório sempre reflete **100% dos dados do banco** dentro do filtro, independente do que já está carregado em tela.

**3. Validação**
- Após a mudança, exportar junho/Contagem e conferir se aparecem os 1.548 registros de 01/06 a 30/06.

### Arquivos editados
- `src/hooks/useWithdrawals.ts`
- `src/pages/History.tsx`
