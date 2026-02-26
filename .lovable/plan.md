

## Problema identificado

O scanner procura funcionários comparando o valor lido do QR Code com o campo `employee.qrCode`, que é gerado automaticamente como `EMP-334-1234567890-abc123def` na importacao. Porém, os QR Codes físicos que voce tem (como o da Ana Claudia, matricula 334) provavelmente contém um valor diferente -- talvez apenas a matrícula "334", ou o nome, ou outro formato.

Por isso, o scanner nunca encontra o funcionário e mostra "Funcionário não encontrado".

## Solucao

1. **`src/pages/Scanner.tsx`** -- Alterar `handleScan` para procurar o funcionário de 3 formas: primeiro pelo campo `qrCode` (match exato), depois pela matrícula (`registration`), e por ultimo verificando se o texto escaneado contém a matrícula. Isso garante compatibilidade com QR codes gerados pelo sistema e com QR codes externos/pré-existentes.

2. **`src/lib/importUtils.ts`** -- Alterar `convertToEmployees` para gerar o `qrCode` baseado apenas na matrícula (ex: `EMP-334`) sem timestamp/random, tornando-o previsível e reprodutível. Isso permite que QR codes gerados pelo app correspondam a um formato fixo.

3. **Adicionar campo de entrada manual** -- Na tela do scanner, adicionar um botão/input para digitar a matrícula manualmente como fallback, caso a câmera falhe ou o QR code nao seja reconhecido.

