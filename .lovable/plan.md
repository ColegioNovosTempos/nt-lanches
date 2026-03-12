

## Plano: Remover Filtro de Funcionarios por Unidade

### Problema
Os mesmos funcionarios servem ambas as unidades. Nao faz sentido filtrar funcionarios por unidade — apenas as **retiradas** precisam ser separadas por unidade (para relatorios e dashboard).

### Mudancas

**1. `src/hooks/useEmployees.ts`**
- Remover o filtro `.eq('unit', currentUnit)` do fetch — buscar TODOS os funcionarios sempre
- Remover import do `useUnit`

**2. `src/hooks/useWithdrawals.ts`**
- Manter o filtro `.eq('unit', currentUnit)` nas retiradas (relatorios separados)
- Manter gravacao de `unit` ao inserir retirada

**3. `src/pages/AdminEmployees.tsx`**
- Remover campo "Unidade" do formulario de adicionar/editar funcionario (nao faz sentido se todos sao compartilhados)

Resultado: Scanner mostra todos os funcionarios independente da unidade. Retiradas continuam sendo gravadas e filtradas pela unidade selecionada no terminal. Dashboard e relatorios mostram dados separados por unidade.

