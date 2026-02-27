

## Diagnóstico

O problema pode ser que o scanner lê o QR code mas o valor decodificado não corresponde a nenhum funcionário, **ou** que o scanner nem consegue ler. Para descobrir qual dos dois, preciso ver o que está acontecendo.

## Plano

1. **Adicionar modo debug no Scanner** — Exibir na tela o último valor lido pelo scanner e o resultado da busca (encontrado/não encontrado). Assim, quando você escanear um QR code, vai aparecer na tela exatamente o texto que foi decodificado e poderemos comparar com os dados dos funcionários.

2. **Adicionar log visível de tentativas** — Mostrar uma lista das últimas tentativas de scan com o valor lido, para que possamos ver se o scanner está lendo algo ou não.

### Alterações

- **`src/pages/Scanner.tsx`**: Adicionar estado `lastScannedValue` que mostra o último valor decodificado pelo scanner. Exibir um card de debug abaixo do scanner mostrando esse valor e quantos funcionários existem no localStorage.

- **`src/components/QRScanner.tsx`**: Adicionar callback extra para informar cada tentativa de leitura (mesmo que falhe na busca), para debug.

Isso nos permitirá ver exatamente o que está acontecendo quando você escaneia um QR code no celular.

