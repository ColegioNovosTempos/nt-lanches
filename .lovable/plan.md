

## Plano: Melhorias visuais sem alterar cores — manter tema branco, mais intuitivo e agradavel

### O que muda

O tema continua branco (light) como padrão. O ThemeToggle permanece para quem quiser dark mode, mas o default volta a ser light (forçar `light` no localStorage se não houver preferência salva).

### Melhorias visuais planejadas

**1. Layout / Header (Layout.tsx)**
- Adicionar sombra suave no header (`shadow-sm`) para separação visual mais clara
- Aumentar levemente o padding interno
- Melhorar espaçamento do badge de unidade e botões no mobile

**2. Unit Selector fullscreen (UnitSelector.tsx)**
- Adicionar um gradiente sutil de fundo (`gradient-hero`)
- Cards de unidade com sombra e ícone maior, visual mais "premium"
- Adicionar a descrição embaixo do nome da unidade

**3. Scanner — tela principal (Scanner.tsx)**
- Cantos mais arredondados e sombras suaves nos cards
- Botão de entrada manual mais visível com ícone destacado
- Melhorar espaçamento geral

**4. Stats Cards (StatsCard.tsx)**
- Adicionar sombra mais pronunciada no hover
- Valor numérico com tamanho maior para destaque
- Separador sutil entre ícone e conteúdo

**5. Dashboard (AdminDashboard.tsx)**
- Cards de resumo com sombra e hover suave
- Melhor hierarquia tipográfica no header (data/hora menores)
- Seções com títulos mais visíveis

**6. Histórico (History.tsx)**
- Filtros com fundo mais sutil, bordas arredondadas
- Cards de resumo com sombras leves
- Barra de contagem com visual mais limpo

**7. Admin painel (Admin.tsx)**
- Cards de navegação com sombra e transição de elevação no hover
- KPI cards com layout mais espaçado

**8. ThemeToggle — default light**
- Mudar inicialização: se não houver tema salvo, usar `light` (não seguir `prefers-color-scheme`)

### Arquivos editados
- `src/components/ThemeToggle.tsx` — default light
- `src/components/Layout.tsx` — header shadow, espaçamento
- `src/components/UnitSelector.tsx` — visual premium
- `src/components/StatsCard.tsx` — sombras e tipografia
- `src/pages/AdminDashboard.tsx` — hierarquia visual
- `src/pages/Admin.tsx` — cards com elevação
- `src/pages/History.tsx` — filtros e cards
- `src/components/scanner/EmployeeCard.tsx` — sombra e espaçamento

Nenhuma cor será alterada. Foco em sombras, espaçamento, tipografia e micro-interações.

