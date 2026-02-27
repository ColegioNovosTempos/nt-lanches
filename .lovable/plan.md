

## Problema identificado

O conteúdo dos QR Codes físicos contém **"NOME CÓDIGO"** (nome primeiro, depois o código), mas o sistema gera o campo `qrCode` como `EMP-{matrícula}`. Por isso o scanner não encontra correspondência.

## Plano

### 1. `src/lib/importUtils.ts` — Ajustar geração do qrCode
- Na função `convertToEmployees` (linha 189), alterar de `EMP-${row.registration.trim()}` para `${row.name.trim()} ${row.registration.trim()}` (nome + espaço + código), espelhando o conteúdo real dos QR Codes.

### 2. `src/pages/AdminEmployees.tsx` — Ajustar criação manual
- Na função `handleAddEmployee` (linha 95), alterar o `qrCode` de `EMP-${registration}` para `${name} ${registration}`.

### 3. `src/lib/qrMatching.ts` — Melhorar matching
- Adicionar estratégia de busca que compare o valor escaneado com a combinação `"nome + matrícula"` do funcionário (normalizado e em uppercase), garantindo que QR Codes no formato "NOME CÓDIGO" sejam reconhecidos mesmo que haja pequenas variações.

