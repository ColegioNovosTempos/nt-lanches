

## Plano: Adicionar botão "Excluir Todos" na tela de funcionários

Adicionar um botão na página `AdminEmployees` para excluir todos os funcionários de uma vez, com confirmação via `AlertDialog`.

### Alteração única:
**`src/pages/AdminEmployees.tsx`**
- Adicionar botão "Excluir Todos" ao lado dos botões "Importar" e "Novo Funcionário"
- Envolver com `AlertDialog` para confirmação antes de apagar
- Ao confirmar: limpar array de employees e withdrawals do localStorage
- Botão só aparece quando há funcionários cadastrados

