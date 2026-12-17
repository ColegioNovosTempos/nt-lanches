# Correção do leitor nos aparelhos

- [x] Estabilizar exclusão permanente preservando históricos e impedir restauração por leituras antigas ou liberação por edição sem mudança explícita; 16 testes passaram. Exclusão com PIN na tela permanece não verificada por indisponibilidade de sessão administrativa neste projeto externo.

- [x] Corrigir Liberado/Bloqueado: estado salvo aparece imediatamente, confirmação confere autorização atual e novas retiradas de bloqueados são rejeitadas nas duas unidades; 40 testes aprovados e bloqueio real conferido nas telas sem alterar históricos. Alteração administrativa com PIN não foi verificada no navegador por indisponibilidade de sessão neste projeto externo.

- [x] Ampliar a leitura para toda a imagem da câmera nas duas unidades, sem quadrado limitador (12 testes aprovados; câmera simulada reproduzindo vídeo em Betim e Contagem, sem região restrita; históricos preservados).

- [x] Corrigir e verificar o leitor de Contagem e troca de unidade, sem alterar históricos (28 testes aprovados; câmera simulada reativou após falha e leu QR antes e depois de trocar Betim/Contagem; confirmação no aparelho físico ainda depende do usuário).
- [ ] Reduzir o carregamento do Histórico usando filtros de datas, preservando relatórios completos.
- [ ] Limpar retiradas antigas e definir limpeza a cada quatro meses — aguardando confirmação do corte, unidades e preservação dos relatórios; não apagar funcionários nem configurações.

- [x] Corrigir o corte do Resumo Geral no PDF e verificar relatórios longos, sem alterar históricos (cinco cenários conferidos visualmente, incluindo exportação real de Contagem com 9.826 retiradas; resumo inteiro e departamentos paginados, sem cortes).

- [x] Corrigir e verificar a reativação após falha no celular, preservando os históricos (23 testes aprovados; botão abriu vídeo ao vivo com câmera simulada após falha).
- [x] Corrigir a seleção de câmera e as tentativas alternativas sem alterar históricos.
- [x] Testar abertura, permissões, leitura e recuperação do leitor (20 testes aprovados; câmera simulada abriu, leu e reabriu sem erros).
# Atualização facial do ZIP

- [x] Aplicar funções privadas de cadastro facial e origem Facial sem alterar históricos; consultas e telas confirmaram 5.801 registros em Betim e 12.468 em Contagem.
- [x] Integrar QR e rosto na mesma câmera, cadastro guiado e convites por link; modelos carregados e câmera simulada conferida nas duas unidades.
- [x] Verificar testes, telas e revisão: 62 testes aprovados, build OK e revisão sem achados. Cadastro guiado conferido com convite simulado; acessos sem autorização recusados.
- [ ] Validar reconhecimento facial em aparelho real e geração/ativação com PIN real — depende de administrador e pessoa cadastrada; não foram criadas amostras nem retiradas de teste.
# Fila de retirada no Scanner
- [x] Manter QR e rosto na mesma câmera com fila única para QR, rosto e entrada manual; painel fixo via portal, confirmação individual com nova validação e avisos de três segundos. 67 testes aprovados; leitura QR real simulada, avanço/cancelamento da fila e posição no computador/celular conferidos sem gravar dados reais.

# Abertura do cadastro facial
- [x] Abrir convites válidos diretamente na câmera ampliada, com instruções acima e autorização no botão final, sem formulário inicial; 69 testes aprovados, câmera simulada conferida no computador/celular, convites inválidos recusados e revisão sem achados. Validação com rosto real depende do aparelho do usuário.

# Conclusão automática do cadastro facial
- [x] Concluir o cadastro sozinho quando todos os ângulos ficarem verdes, mostrando "Cadastro facial concluído" sem nenhum clique; autorização exibida acima da câmera antes da captura. 73 testes aprovados, build OK e página conferida no navegador sem botão de confirmação.

# Cadastros por link sempre aceitos
- [x] Remover o bloco com texto e botões de ativação da tela do leitor; qualquer aparelho se ativa sozinho, sem PIN. A ativação é permanente, sem validade nem renovação, inclusive nas ativações antigas. 77 testes aprovados, conferência real no navegador e revisão independente sem achados.

# Câmera do cadastro presencial no celular
- [x] Corrigir o toque em "Abrir câmera", centralizar a janela e eliminar a rolagem lateral da página de funcionários, mantendo a rolagem vertical e os cadastros existentes. 80 testes aprovados; abertura, fechamento, reabertura e cadastro por link conferidos com câmera simulada em 390 e 320 pixels, sem rolagem lateral. Validação com câmera física depende do aparelho do usuário.
