

## Diagnóstico

O problema real é simples: **a tabela `employees` no Supabase está vazia** (0 registros). Quando migramos de localStorage para Supabase, os dados não foram transferidos. Por isso, qualquer QR code escaneado resulta em "Funcionário não encontrado" -- não há ninguém para encontrar.

A lógica de matching (`qrMatching.ts`) e o scanner (`QRScanner.tsx`) estão funcionando corretamente. O QR é lido e decodificado, mas a busca contra uma lista vazia sempre falha.

## Plano

### 1. Verificar e corrigir problemas no scanner
- Adicionar um **debounce/cooldown** no scanner para evitar leituras duplicadas (atualmente dispara `onScan` repetidamente enquanto o QR está visível)
- Parar o scanner após uma leitura bem-sucedida para evitar processamento duplo

### 2. Adicionar indicador claro de "banco vazio"
- Quando `employees.length === 0`, mostrar um aviso proeminente na tela do scanner dizendo "Nenhum funcionário cadastrado" com link direto para cadastrar
- Impedir tentativas de matching quando não há dados

### 3. Simplificar o fluxo de cadastro de funcionários
- O cadastro já funciona via `/admin/employees`, mas os dados precisam ser inseridos. Vou garantir que o fluxo esteja limpo e funcional

### 4. Adicionar log no scanner mostrando o que foi lido
- Manter o debug card visível para confirmar que o QR está sendo decodificado corretamente
- Mostrar claramente quantos funcionários estão no banco

## O que NÃO precisa mudar
- A lógica de matching em `qrMatching.ts` já é robusta (8 estratégias, normalização de acentos, case-insensitive)
- O componente `QRScanner.tsx` já funciona (usa html5-qrcode com câmera traseira)
- A integração com Supabase está configurada corretamente

## Próximo passo do usuário
Após a implementação, será necessário **cadastrar os funcionários** no painel admin (`/admin/employees`) para que o scanner possa encontrá-los.

