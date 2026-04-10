

## Plano: Corrigir duplicidades em Contagem e desbloquear tarde

### Problema

O scanner está registrando múltiplas retiradas no mesmo período para o mesmo funcionário. Exemplo: Alysson Lamartine tem 3 registros idênticos às 10:49 da manhã, Welton Rocha tem 38 duplicados. Isso acontece porque:

1. O QR code é escaneado múltiplas vezes rapidamente antes do estado `withdrawals` atualizar via realtime
2. O `isProcessingRef` só protege contra scans duplicados na UI, mas o `addWithdrawal` não tem proteção contra inserções duplicadas
3. Com 3 retiradas de manhã, o limite diário (2) é atingido e a tarde fica bloqueada

### Correções

**1. Proteção no banco de dados — índice único parcial**
- Criar um índice único em `(employee_id, unit, period, date::date)` que impede inserções duplicadas no mesmo período/dia
- Isso é a proteção definitiva, independente do frontend

**2. Proteção no frontend — validar antes de inserir**
- Em `handleConfirmWithdrawal` (Scanner.tsx), fazer uma query direta ao Supabase antes de inserir para verificar se já existe retirada naquele período/dia
- Não depender do estado local `withdrawals` que pode estar desatualizado

**3. Limpeza dos dados duplicados existentes**
- Executar SQL para remover os registros duplicados, mantendo apenas o primeiro de cada grupo (employee_id + period + date)

**4. Debounce no scanner**
- Adicionar proteção extra no `handleConfirmWithdrawal` com flag que impede clique duplo no botão de confirmar

### Arquivos editados
- **Migration SQL** — índice único + limpeza de duplicados
- `src/pages/Scanner.tsx` — validação server-side antes de inserir + debounce no confirm
- `src/hooks/useWithdrawals.ts` — `addWithdrawal` com verificação prévia

