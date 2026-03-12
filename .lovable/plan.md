

## Plano: Seletor de Unidade (Betim / Contagem)

### Conceito
Ao abrir o app, o usuario escolhe a unidade (Betim ou Contagem). A escolha fica salva no localStorage do dispositivo. Funcionarios continuam todos juntos no banco -- nao precisa separar. Cada dispositivo funciona como "terminal" de uma unidade.

### Banco de Dados

**Migration 1**: Adicionar coluna `unit` nas duas tabelas:
```sql
ALTER TABLE employees ADD COLUMN unit text NOT NULL DEFAULT 'Betim';
ALTER TABLE withdrawals ADD COLUMN unit text NOT NULL DEFAULT 'Betim';
```

Depois, o admin atualiza cada funcionario para a unidade correta via painel (campo novo no formulario de edicao).

### Novos Arquivos

**`src/contexts/UnitContext.tsx`**
- Context com `currentUnit` (string) e `setCurrentUnit`
- Persiste em `localStorage('selected-unit')`
- Se nenhuma unidade salva, `currentUnit = null` (mostra tela de selecao)

**`src/components/UnitSelector.tsx`**
- Tela fullscreen com logo + 2 botoes grandes: "Betim" e "Contagem"
- Aparece quando `currentUnit === null`
- Botao pequeno no header do Layout para trocar unidade

### Arquivos Modificados

**`src/App.tsx`**
- Envolver com `UnitProvider`

**`src/components/Layout.tsx`**
- Mostrar nome da unidade atual no header
- Botao para trocar unidade (abre seletor)

**`src/hooks/useEmployees.ts`**
- Adicionar `unit` no mapeamento DB ↔ Employee
- Filtrar `employees` pela `currentUnit` no fetch (`.eq('unit', currentUnit)`)

**`src/hooks/useWithdrawals.ts`**
- Adicionar `unit` no mapeamento e no insert
- Filtrar pela `currentUnit` no fetch

**`src/pages/Scanner.tsx`**
- Se `currentUnit === null`, mostrar `UnitSelector` ao inves do scanner
- Gravar `unit` na retirada

**`src/pages/AdminEmployees.tsx`**
- Campo select "Unidade" no formulario de adicionar/editar funcionario
- Filtrar lista pela unidade atual (com opcao de ver todas)

**`src/pages/AdminDashboard.tsx`**
- Filtrar stats pela unidade atual
- Mostrar "Dashboard - Betim" ou "Dashboard - Contagem" no titulo

**`src/pages/History.tsx`**
- Filtrar por unidade atual
- Titulo indica a unidade

**`src/lib/exportUtils.ts`**
- Incluir "Unidade" no titulo do relatorio PDF/Excel

**`src/types/index.ts`**
- Adicionar `unit: string` em `Employee` e `Withdrawal`

### Fluxo
1. Abre o app → tela de selecao de unidade (Betim / Contagem)
2. Escolhe → salva no localStorage, entra no scanner
3. Scanner so mostra funcionarios daquela unidade
4. Retiradas sao gravadas com a unidade
5. Dashboard e relatorios filtram pela unidade
6. Admin pode trocar unidade pelo header a qualquer momento
7. Para separar os funcionarios existentes: admin edita cada um no painel e marca a unidade correta

