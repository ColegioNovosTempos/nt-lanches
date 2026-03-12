

## Analise do Problema

O problema persiste porque **nao sabemos o que os QR codes fisicos realmente contem**. Os QR codes tem um logo "Novos Tempos" no centro, o que pode dificultar a decodificacao. Existem 3 cenarios possiveis:

1. **QR nao decodifica** -- o logo no centro impede a leitura pela biblioteca html5-qrcode
2. **QR decodifica algo inesperado** -- pode ser uma URL, um JSON, ou formato diferente de "Nome - Codigo"
3. **Funcionarios nao estao cadastrados** -- os dados no localStorage nao correspondem

## Plano de Acao

### 1. Adicionar console.log detalhado no scanner para capturar exatamente o que acontece
Em `src/components/QRScanner.tsx`, adicionar logs no callback de sucesso E no callback de falha para saber se o QR esta sendo decodificado ou nao.

### 2. Re-adicionar entrada manual de matricula como fallback
Em `src/pages/Scanner.tsx`, voltar com o campo de entrada manual (que foi removido anteriormente). Isso permite que o usuario digite a matricula quando o scanner falhar, garantindo que o sistema funcione mesmo com problemas de leitura.

### 3. Tornar o matching ainda mais tolerante
Em `src/lib/qrMatching.ts`:
- Adicionar estrategia que extrai numeros de URLs (caso o QR contenha algo como `https://site.com/aluno/232`)
- Reduzir threshold de digitos de 3 para 1 caractere
- Adicionar matching por qualquer substring numerica encontrada no valor escaneado

### 4. Melhorar configuracao do scanner para QR codes com logo
Em `src/components/QRScanner.tsx`:
- Aumentar area de leitura (qrbox)
- Habilitar formatos adicionais de codigo
- Tentar configuracoes mais permissivas para lidar com QR codes com logo embutido

### Arquivos alterados
- `src/components/QRScanner.tsx` -- logs + configuracao melhorada
- `src/pages/Scanner.tsx` -- re-adicionar entrada manual
- `src/lib/qrMatching.ts` -- matching mais tolerante (URL, threshold menor)

