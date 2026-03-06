

## Diagnóstico Real

O QR code `Adriana de Souza Pedro Silva - 259` **deveria funcionar** com a lógica atual. A normalização converte o `-` em espaço, resultando em `ADRIANA DE SOUZA PEDRO SILVA 259`, que é exatamente o `qr_code` no banco (`Adriana de Souza Pedro Silva 259`).

**O problema real é um race condition**: o Scanner.tsx **não espera os funcionários carregarem do Supabase** antes de ativar a câmera. No celular (conexão mais lenta), o QR é escaneado enquanto `employees` ainda é um array vazio (`[]`). Por isso sempre dá "não encontrado".

Evidências:
- `useEmployees()` retorna `loading` mas o Scanner.tsx **ignora completamente** o estado `loading`
- O `QRScanner` é ativado com `isActive={step === 'scanning'}` imediatamente, sem verificar se os dados carregaram
- No debug card, provavelmente mostra "0 funcionário(s) no banco" no momento do scan

## Plano

### 1. Bloquear scanner até os dados carregarem
- Extrair `loading` de `useEmployees()`
- Passar `isActive={step === 'scanning' && !loading && employees.length > 0}` ao QRScanner
- Mostrar spinner/indicador "Carregando funcionários..." enquanto `loading === true`

### 2. Mostrar contagem de funcionários carregados
- Exibir badge visível: "189 funcionários carregados" quando pronto
- Se após carregar `employees.length === 0`, mostrar o aviso existente de "Nenhum funcionário cadastrado"

### 3. Adicionar retry automático
- Se o fetch falhar (erro de rede), mostrar botão "Tentar novamente" com `refetch`

Essas mudanças são em **um único arquivo**: `src/pages/Scanner.tsx` (linhas ~59 e ~150-160).

