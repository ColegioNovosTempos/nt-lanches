

## Plano: Adicionar botão "Gerador QR" no header

O usuário quer um botão na área do header (entre o badge de unidade e a navegação desktop) que abre o link externo `https://geradordeqrcodeient.lovable.app`.

### Alteração em `src/components/Layout.tsx`

1. **Desktop**: Adicionar um link/botão "Gerador QR" com ícone `QrCode` na nav desktop, antes dos itens existentes, que abre o link em nova aba (`target="_blank"`)
2. **Mobile**: Adicionar o mesmo botão na barra de navegação inferior (bottom nav) como um item adicional

O botão terá estilo consistente com os demais itens de navegação — ícone + label, com visual discreto.

### Arquivo editado
- `src/components/Layout.tsx` — adicionar link externo na nav desktop e mobile

