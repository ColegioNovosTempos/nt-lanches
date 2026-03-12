

## Plano: Evitar leitura dupla do QR Code

### Problema
O scanner QR lê o mesmo código duas vezes rapidamente antes do React atualizar o estado e desativar a câmera. Isso registra duas retiradas (manhã e tarde, ou duas no mesmo período), bloqueando o funcionário indevidamente.

### Causa raiz
O callback `handleScan` muda o `step` via setState, mas o scanner continua ativo até o próximo render. O cooldown de 3s no `QRScanner` evita duplicatas idênticas, mas o `handleScan` no `Scanner.tsx` não tem proteção — ele processa cada chamada.

### Solução
Adicionar um **ref de controle** (`isProcessingRef`) no `Scanner.tsx`:

1. **`src/pages/Scanner.tsx`** — Criar `const isProcessingRef = useRef(false)`
   - No início de `handleScan`: se `isProcessingRef.current === true`, retornar imediatamente (ignorar)
   - Antes de processar (set step, set employee): setar `isProcessingRef.current = true`
   - No `handleReset`: setar `isProcessingRef.current = false`

Isso garante que, mesmo que o scanner dispare o callback múltiplas vezes antes do React re-renderizar, apenas a primeira leitura será processada.

### Mudança secundária
- Aumentar o cooldown no `QRScanner.tsx` de 3s para 5s como camada extra de segurança

