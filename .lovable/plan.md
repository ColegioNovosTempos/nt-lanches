

## Plano: Layout Mobile Compacto para Agilidade no Scanner

### Problema
Na tela de selecao de refeicao (390px mobile), o usuario precisa rolar para baixo para ver todos os botoes e confirmar. Os botoes de tipo de refeicao sao grandes demais (p-8, icones h-10, grid col-1) e o EmployeeCard tambem ocupa muito espaco vertical.

### Mudancas

**1. MealTypeSelector (`src/components/MealTypeSelector.tsx`)**
- Mudar grid de `grid-cols-1` para `grid-cols-3` sempre (remover breakpoint sm)
- Reduzir padding de `p-8` para `p-3`
- Reduzir icones de `h-10 w-10` / `p-5` para `h-6 w-6` / `p-2`
- Reduzir texto de `text-xl` para `text-sm`
- Reduzir gap de `gap-4` para `gap-2`
- Layout horizontal compacto que cabe numa linha

**2. EmployeeCard (`src/components/scanner/EmployeeCard.tsx`)**
- Reduzir padding e avatar (p-6 → p-4, avatar p-4 → p-2, icone h-10 → h-6)
- Nome de `text-2xl` para `text-lg`
- Mais compacto para liberar espaco vertical

**3. Scanner select-meal step (`src/pages/Scanner.tsx`)**
- Reduzir spacing do container de `space-y-6` para `space-y-3`
- Titulo "Selecione o tipo" de `text-xl` para `text-base`
- Botoes Cancelar/Confirmar de `h-12` para `h-10`

Resultado: tudo visivel sem scroll na tela de 390x681px.

