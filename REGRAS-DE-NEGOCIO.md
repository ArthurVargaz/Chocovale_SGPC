# Regras de negócio — SGPC ChocoVale

## 1. Linhas e máquinas

- A fábrica tem dois tipos de linha: **Regular** (barras tradicionais) e **Natal** (barra sazonal).
- Cada máquina é uma linha do quadro de programação e pertence a um tipo: Regular ou Natal.
- Pode haver mais de uma máquina do mesmo tipo funcionando ao mesmo tempo.
- **Regular e Natal nunca se misturam**: nem na seleção de pedidos, nem numa OP, nem no quadro.
- As 3 etapas de fabricação de cada produto rodam na máquina da sua linha.

## 2. Pedidos

- Cada pedido tem **um único produto**.
- A quantidade do pedido precisa ser **maior ou igual ao lote mínimo** do produto (40 un. nas barras tradicionais e 25
  un. na de Natal).
- Um pedido só pode ser **editado ou cancelado** enquanto estiver pendente e sem OP.
- Cada pedido pendente sem OP mostra se é **Atendível** (o estoque cobre) ou se tem **Falta material**.
- Todos os pedidos devem ser entregues **até 20 de dezembro**.

## 3. Geração da OP (ordem de produção)

- Só podem ser selecionados pedidos **pendentes e sem OP**, todos da **mesma linha**.
- Pedidos de produtos diferentes da mesma linha podem ir juntos na mesma OP.
- O sistema calcula o material necessário **com a perda**:
  `necessidade = quantidade × quantidade do material por unidade × (1 + perda % / 100)`.
- Se faltar algum material, a OP **não é gerada** e o sistema mostra o que falta e o prazo de reposição.
- Se não faltar nada, a OP é criada em **A programar** e o material fica **reservado**.

## 4. Estoque

- **Saldo livre** = estoque físico − estoque reservado.
- O material fica **Crítico** quando o estoque físico está abaixo do estoque mínimo.

| Quando | O que acontece no estoque |
|---|---|
| Gerar OP | Reserva o material |
| Iniciar a produção | Dá baixa: tira do físico e da reserva |
| Cancelar a OP (antes de iniciar) | Devolve a reserva |

## 5. Programação (quadro semanal)

- A OP é arrastada para um dia útil (segunda a sexta) numa máquina **disponível** do **mesmo tipo de linha**.
- Não dá para programar em dia que já passou nem em dia com a máquina **100% ocupada**.
- Se a OP não couber no dia, o restante continua nos próximos dias úteis (card de **continuação**).
- Cada máquina tem um limite de **horas por dia**. Ela pode fazer várias OPs no mesmo dia, desde que a soma do tempo
  não passe desse limite.
- Uma OP programada pode voltar para **A programar** ou ser movida para outro dia ou outra máquina do mesmo tipo.
- Uma OP só pode ser **cancelada antes de iniciar**. Ao cancelar, os pedidos voltam a ficar pendentes sem OP.

## 6. Produção

- **Iniciar** só é possível se:
  - a OP estiver programada;
  - a máquina estiver disponível;
  - não houver outra OP rodando na mesma máquina;
  - a máquina ainda tiver horas livres no dia.
- **Parada de linha** pausa o cronômetro (não precisa informar motivo). **Retomar** segue as mesmas regras de iniciar.
- Quando a máquina atinge as horas do dia, a produção **pausa sozinha**. O restante fica para o dia seguinte, quando o
  técnico clicar em **Retomar**.
- A quantidade produzida é estimada pelo tempo, um produto da OP depois do outro.
- **Concluir** considera sempre **toda a quantidade planejada** como produzida.

## 7. Recursos (máquinas)

- Status possíveis: **disponível**, **em manutenção** ou **inativo**.
- Máquina em manutenção ou inativa fica **cinza** e não recebe nem produz OPs.
- Colocar uma máquina em manutenção **pausa** a OP que estiver rodando nela.

## 8. Status de pedidos e OPs

| Momento | Pedido | OP |
|---|---|---|
| Pedido cadastrado | Pendente | — |
| Gerar OP | Pendente | A programar |
| Arrastar para o quadro | Pendente | Programada |
| Iniciar a produção | Em produção | Em produção |
| Concluir | Atendido | Concluída |
| Cancelar a OP | Pendente (sem OP) | Cancelada |
| Cancelar o pedido | Cancelado | — |

## 9. Importação de dados

- Não há formulários de cadastro: os dados entram pelos botões **Importar**, com arquivos `.json` ou `.txt` no
  layout da disciplina. A única exceção é o formulário de **editar pedido**.
- Ordem de importação: recursos → materiais → produtos → estrutura dos produtos → estoque → pedidos → ordens.
- Um código que ainda não existe (produto, material, recurso ou pedido) faz a importação ser recusada.
- Antes de gravar, o sistema mostra uma prévia e a lista de erros. A gravação é **tudo ou nada**: com qualquer erro,
  nada é gravado.
- Código que já existe é **atualizado**; código novo é **criado**.
- Exceção: importar ordens **só adiciona OPs** e nunca muda as que já estão no quadro. Se o número já existir, a OP do
  arquivo entra com o próximo número livre.
- Um pedido só pode estar em uma OP ativa.
- Pedido que está numa OP em aberto não pode ter produto, quantidade, data do pedido ou status trocados.
- Importar ordens **não mexe no estoque**: as reservas já vêm no arquivo de estoque.
