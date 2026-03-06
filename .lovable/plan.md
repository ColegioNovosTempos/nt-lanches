

## Situacao Atual

O sistema ja salva as retiradas no Supabase e tem exportacao basica (PDF/Excel) na pagina de Historico. Porem, os relatorios sao simples -- apenas uma lista de retiradas. Para ter **melhor controle**, o sistema precisa de relatorios mais organizados e completos.

## Plano de Melhorias

### 1. Melhorar os relatorios PDF e Excel existentes

**PDF** (`src/lib/exportUtils.ts`):
- Adicionar coluna "Periodo" (Manha/Tarde) e "Departamento" na tabela
- Incluir resumo por periodo (quantas retiradas manha vs tarde)
- Incluir resumo por departamento
- Adicionar cabecalho com logo/nome da empresa "NT Lanchonete"

**Excel** (`src/lib/exportUtils.ts`):
- Adicionar colunas "Periodo" e "Departamento"
- Estilizar cabecalho (fundo verde, negrito, bordas)
- Adicionar aba "Resumo" com totais por tipo, periodo e departamento
- Adicionar aba "Por Funcionario" com contagem individual de retiradas

### 2. Adicionar exportacao de lista de funcionarios

Nova funcao `exportEmployeesToExcel` e `exportEmployeesToPDF` em `exportUtils.ts`:
- Lista com Nome, Matricula, Departamento, Status (Ativo/Bloqueado), Periodos permitidos
- Botao de exportar na pagina `/admin/employees`

### 3. Melhorar a pagina de Historico

**`src/pages/History.tsx`**:
- Adicionar filtro por departamento
- Adicionar filtro por periodo (Manha/Tarde)
- Mostrar cards de resumo no topo (total do periodo filtrado, por tipo, por periodo)
- Adicionar coluna "Periodo" e "Departamento" na tabela de retiradas

### 4. Atualizar a WithdrawalTable

**`src/components/WithdrawalTable.tsx`**:
- Adicionar colunas "Periodo" (Manha/Tarde com badge) e "Departamento"
- Manter responsivo (esconder departamento em mobile)

### Arquivos a modificar
- `src/lib/exportUtils.ts` -- melhorar PDF/Excel, adicionar export de funcionarios
- `src/pages/History.tsx` -- novos filtros, cards de resumo
- `src/components/WithdrawalTable.tsx` -- novas colunas
- `src/pages/AdminEmployees.tsx` -- botoes de exportar funcionarios

