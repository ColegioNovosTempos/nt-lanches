# Plano: estabilizar câmera, leitura e registro dos QR Codes

## Problemas confirmados

- O registro recente mostra `NotFoundError: Requested device not found`: o scanner tenta abrir uma câmera indisponível ou reinicia enquanto a anterior ainda está sendo encerrada.
- O início e o encerramento da câmera são assíncronos e podem acontecer ao mesmo tempo, criando tela preta, câmera desligada e demora para recuperar.
- A câmera não é reiniciada de forma confiável quando o navegador volta do segundo plano, bloqueia a tela ou perde a câmera temporariamente.
- Um QR não localizado interrompe o atendimento com uma tela vermelha detalhada; o operador precisa reiniciar manualmente.
- A gravação duplicada hoje é ignorada silenciosamente, mas a tela pode mostrar “Retirada registrada”, mesmo quando nenhum novo registro foi criado.
- A validação usa a lista local de retiradas, que pode estar atrasada em acessos simultâneos; o banco deve continuar sendo a confirmação final.

## Correções

### 1. Tornar a câmera auto-recuperável
- Reestruturar o controle do leitor para permitir somente uma operação de iniciar/parar por vez.
- Encerrar e limpar corretamente a instância anterior antes de criar outra.
- Tentar primeiro a câmera traseira; se ela não existir, usar automaticamente uma câmera disponível.
- Diferenciar mensagens de câmera inexistente, permissão negada, câmera ocupada e falha temporária.
- Adicionar tentativa automática curta para falhas temporárias, sem criar reinícios em loop.
- Reiniciar a leitura quando a página voltar a ficar visível e quando a câmera perder a transmissão.
- Manter um botão “Reativar câmera” para recuperação imediata.

### 2. Evitar travamentos entre as etapas
- Parar a câmera assim que um código válido for aceito, sem esperar a troca visual da tela.
- Ignorar callbacks atrasados de uma câmera que já foi desligada.
- Liberar todos os bloqueios ao cancelar, concluir, falhar ou voltar para um novo atendimento.
- Evitar atualizações de tela depois que o leitor já foi desmontado.

### 3. Melhorar a leitura dos QR Codes
- Tornar a área de leitura adaptável ao tamanho da tela, evitando uma caixa fixa maior que alguns celulares.
- Manter as correspondências exatas por QR e matrícula e eliminar correspondências parciais perigosas com valores vazios ou ambíguos.
- Adicionar testes para formatos reais: nome + matrícula, apenas matrícula, URL, acentos, separadores, QR universal e códigos inválidos.
- Não mostrar detalhes técnicos e contagem de funcionários na tela operacional; oferecer “Tentar novamente” e “Entrada manual”.

### 4. Confirmar o registro real
- Fazer `addWithdrawal` retornar claramente se gravou ou se o banco bloqueou uma duplicidade.
- Mostrar sucesso somente depois de uma inserção confirmada.
- Se outro terminal já registrou a mesma pessoa no mesmo período, mostrar bloqueio correto em vez de sucesso falso.
- Atualizar os dados após gravar ou detectar duplicidade para Betim e Contagem permanecerem sincronizadas.

### 5. Validar o fluxo completo
- Executar os testes de correspondência e adicionar testes de regressão.
- Verificar scanner, erro de QR, recuperação da câmera, entrada manual, confirmação e novo atendimento.
- Conferir que o projeto compila sem erros e que a interface continua leve no celular.

## Resultado esperado

O leitor se recupera sem precisar fechar o sistema, erros de QR não travam o atendimento e a tela só confirma retiradas realmente salvas.
