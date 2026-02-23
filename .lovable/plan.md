

## Plano: Limitar retiradas para funcionários específicos

### O que será feito

Adicionar um campo opcional `maxWithdrawalsPerDay` no cadastro de cada funcionário, permitindo configurar individualmente quantas vezes ele pode lanchar por dia. Os dois funcionários indicados (**Matheus Lages de Freitas Maia Araújo** e **Jéssica Thâmara Dias Bitancurt Leite**) terão esse limite configurado como **1**.

### Como vai funcionar

- Funcionários sem configuração individual seguem o limite global (2 por dia)
- Funcionários com limite individual usam o valor personalizado
- Na tela de edição do funcionário, aparecerá um campo "Limite diário de retiradas" para o admin ajustar

### Detalhes técnicos

1. **`src/types/index.ts`** -- Adicionar campo opcional `maxWithdrawalsPerDay?: number` na interface `Employee`

2. **`src/pages/Scanner.tsx`** -- Alterar a validação em `validateWithdrawal` para usar `employee.maxWithdrawalsPerDay ?? settings.maxWithdrawalsPerDay` ao verificar o limite diário

3. **`src/pages/AdminEmployees.tsx`** -- Adicionar campo de input numérico "Limite diário de retiradas" nos diálogos de adicionar/editar funcionário

4. **`src/lib/importUtils.ts`** -- Manter o padrão (sem limite individual) na função `convertToEmployees`, para que funcionários importados usem o limite global

5. **Configuração inicial** -- Após a implementação, os dois funcionários mencionados deverão ser editados na tela de admin para ter o limite definido como 1 (ou posso buscá-los pelo nome no localStorage e configurar automaticamente)

