
Objetivo imediato:
- Capturar exatamente o conteúdo de cada QR que você possui e comparar automaticamente com funcionários cadastrados, sem digitação manual.

Plano de implementação:
1. Corrigir consistência de payload de QR no cadastro
   - Ajustar `src/pages/AdminEmployees.tsx` para gerar `qrCode` estável (`EMP-${registration}`) igual ao importador.
   - Normalizar `registration` ao salvar (trim).
2. Criar util de normalização/matching de QR
   - Criar função única (ex.: `src/lib/qrMatching.ts`) para:
     - normalizar texto lido (trim, sem espaços invisíveis, uppercase),
     - tentar match por `qrCode`,
     - por `registration`,
     - por versão somente dígitos (fallback).
   - Reusar essa função no `Scanner`.
3. Criar tela “Diagnóstico de QR” por upload de imagens
   - Nova página (ex.: `src/pages/QRDiagnostics.tsx`) com upload múltiplo de fotos (`accept="image/*"`).
   - Para cada imagem: decodificar com `Html5Qrcode.scanFile(...)`.
   - Exibir lista com:
     - arquivo,
     - valor decodificado bruto,
     - funcionário encontrado (nome/matrícula) ou “não encontrado”,
     - motivo provável (payload diferente, QR inválido, imagem sem leitura).
4. Integrar acesso fácil à tela de diagnóstico
   - Adicionar rota em `src/App.tsx` (protegida por `AdminGuard`).
   - Adicionar botão no scanner (“Diagnosticar QRs por imagem”) para você enviar todos os QRs de uma vez.
   - Remover/ocultar bloco de entrada manual da tela de scanner (alinhado ao seu pedido).
5. Melhorar rastreio de erro no scanner
   - Garantir que o log de debug seja alimentado dentro de `handleScan` também (não só via `onRawScan`) para nunca ficar vazio quando houver erro.
   - Mostrar no erro: valor bruto, valor normalizado e regra de match que falhou.

Detalhes técnicos:
- Arquivos principais:
  - `src/pages/Scanner.tsx`
  - `src/components/QRScanner.tsx`
  - `src/pages/AdminEmployees.tsx`
  - `src/App.tsx`
  - `src/lib/qrMatching.ts` (novo)
  - `src/pages/QRDiagnostics.tsx` (novo)
- Biblioteca usada para diagnóstico por imagem: `html5-qrcode` (já instalada), método `scanFile`.
- Resultado esperado:
  - você consegue enviar fotos de todos os QRs,
  - o sistema mostra exatamente o texto de cada QR,
  - e informa automaticamente quais batem com os funcionários e quais estão fora do padrão.
