

## Plano: Garantir que o Histórico funcione perfeitamente

### Problemas identificados

1. **Limite de 1000 registros do Supabase** — A query em `useWithdrawals` não define `.range()`, então o Supabase retorna no maximo 1000 linhas. Se houver mais de 1000 retiradas, dados serao perdidos silenciosamente.

2. **Sem indicador de loading** — A pagina History nao usa o `loading` retornado pelo hook. O usuario ve uma tabela vazia sem saber se ainda esta carregando.

3. **deleteAllWithdrawals nao filtra por unidade** — Apaga TODAS as retiradas de TODAS as unidades, mesmo que o usuario esteja vendo apenas Betim ou Contagem.

4. **Exportacao usa dados filtrados mas sem indicacao clara** — Funciona, mas pode confundir se o usuario exporta com filtros ativos sem perceber.

### Correcoes planejadas

**1. useWithdrawals.ts — Buscar todos os registros (paginacao automatica)**
- Implementar loop que busca em blocos de 1000 usando `.range(from, to)` ate nao haver mais dados
- Garante que TODOS os registros sejam carregados independente da quantidade

**2. useWithdrawals.ts — deleteAllWithdrawals filtrando por unidade**
- Adicionar `.eq('unit', currentUnit)` ao delete para apagar apenas da unidade selecionada
- Protege dados da outra unidade

**3. History.tsx — Adicionar estado de loading**
- Usar o `loading` do hook para mostrar um skeleton/spinner enquanto os dados carregam
- Evita que o usuario veja "nenhuma retirada" enquanto os dados ainda estao sendo buscados

**4. History.tsx — Indicar filtros ativos na exportacao**
- Mostrar aviso quando exportando com filtros ativos para que o usuario saiba que nao esta exportando tudo

### Arquivos editados
- `src/hooks/useWithdrawals.ts` — paginacao e delete por unidade
- `src/pages/History.tsx` — loading state e aviso de filtros na exportacao

