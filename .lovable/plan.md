

## Diagnóstico

O QR lê **"Lucas Israel Lacerda de Oliveira - 328"** → normalizado vira **"LUCAS ISRAEL LACERDA DE OLIVEIRA 328"**. A estratégia 2 do matching compara com `${employee.name} ${employee.registration}` normalizado, que deveria dar o mesmo resultado.

O problema provável é que **o funcionário não existe no sistema** ou o **nome/matrícula está armazenado de forma diferente** (por exemplo, colunas invertidas durante a importação). Sem ver os dados no localStorage, não dá para confirmar.

## Plano

### 1. Adicionar logging detalhado no scanner para diagnóstico
No debug panel do Scanner, mostrar:
- O valor normalizado do QR escaneado
- Os primeiros 5 funcionários cadastrados (nome + matrícula + qrCode) para comparação visual
- O resultado de cada estratégia de matching tentada

### 2. Tornar o matching mais tolerante
Em `src/lib/qrMatching.ts`, adicionar estratégia que extrai o nome e o código do valor escaneado (split pelo último grupo de dígitos) e tenta matching separado por nome E por matrícula, em vez de exigir combinação exata.

### 3. Adicionar fallback: busca por nome parcial + matrícula
Se o QR contém "Nome - Código", extrair a matrícula (últimos dígitos) e buscar funcionário cuja matrícula bata E cujo nome esteja contido no valor escaneado (ou vice-versa). Isso elimina problemas de espaços extras, acentos ou variações de formatação.

### Alterações em arquivos

- **`src/lib/qrMatching.ts`**: Adicionar estratégia "name+registration split" que separa o valor escaneado em parte textual e parte numérica, e busca funcionário onde a matrícula bata com a parte numérica E o nome normalizado esteja contido na parte textual.
- **`src/pages/Scanner.tsx`**: Expandir o debug panel para mostrar os funcionários cadastrados e os valores normalizados sendo comparados.

