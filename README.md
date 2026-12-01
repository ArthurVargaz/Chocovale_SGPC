<div align="center">

<img src="public/logo-sgpc.png" alt="SGPC" width="360">

# SGPC — Sistema de Gestão da Produção de Chocolates

**Planejamento e Controle da Produção (PCP) da ChocoVale Indústria de Chocolates Ltda.**

![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![Bootstrap](https://img.shields.io/badge/Bootstrap_5-7952B3?style=flat-square&logo=bootstrap&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=flat-square&logo=supabase&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-2D3748?style=flat-square&logo=prisma&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel&logoColor=white)

</div>

---

## Sumário

- [Sobre](#sobre)
- [Como usar](#como-usar)
- [Arquivos JSON](#arquivos-json)
  - [Convenções gerais](#convenções-gerais)
  - [Ordem de importação](#ordem-de-importação)
  - [1. recursos.json](#1-recursosjson)
  - [2. materiais.json](#2-materiaisjson)
  - [3. produtos.json](#3-produtosjson)
  - [4. estrutura_produtos.json](#4-estrutura_produtosjson)
  - [5. estoque.json](#5-estoquejson)
  - [6. pedidos.json](#6-pedidosjson)
  - [7. ordens_producao.json](#7-ordens_producaojson)
  - [Regras de consistência](#regras-de-consistência)
  - [Campos extras adotados](#campos-extras-adotados)
- [Telas](#telas)

---

## Sobre

A ChocoVale fabrica barras de chocolate em duas linhas de produção: a **Linha Regular** e a **Linha Natal**.
O SGPC digitaliza o fluxo de produção:

```
Pedido ──► Gerar OP (cálculo com perda + reserva de estoque) ──► Programação no quadro semanal
       ──► Início da produção (baixa de estoque) ──► Conclusão ──► Pedido atendido
```

Telas: **Visão Geral · Pedidos · Ordens de Produção · Estoque · Recursos · Produção**.

---

## Como usar

> 🔗 **Link de Acesso:** [chocovale-sgpc.vercel.app](https://chocovale-sgpc.vercel.app/)

### Primeiros passos

O banco começa vazio. Os dados entram pelos botões **Importar** de cada tela, nesta ordem:

| # | Tela | Botão | Arquivo |
|:-:|---|---|---|
| 1 | Recursos | Importar recursos | `recursos.json` |
| 2 | Estoque | Importar materiais | `materiais.json` |
| 3 | Estoque | Importar produtos | `produtos.json` |
| 4 | Estoque | Importar estrutura de produtos | `estrutura_produtos.json` |
| 5 | Estoque | Importar estoque | `estoque.json` |
| 6 | Pedidos | Importar pedidos | `pedidos.json` |
| 7 | Ordens de Produção | Importar ordens | `ordens_producao.json` |

Cada importação mostra uma prévia (registros novos e a atualizar) ou a lista de erros. Nada é gravado até você
confirmar.

### Dados de teste

A pasta [`dados-teste/`](dados-teste/) tem arquivos prontos para testar o sistema, numerados na ordem da tabela acima.
Importe um por um, do `1` ao `7`:

| # | Arquivo | O que traz |
|:-:|---|---|
| 1 | `1-recursos.json` | 3 máquinas: Máquina 1 (Regular), Máquina 2 (Natal) e Máquina 3 (Natal, em manutenção) |
| 2 | `2-materiais.json` | 10 materiais entre matérias-primas, componentes e embalagens |
| 3 | `3-produtos.json` | 3 barras: 2 da linha Regular e 1 da linha Natal, com roteiro de 3 etapas |
| 4 | `4-estrutura_produtos.json` | Lista de materiais de cada barra, com perda |
| 5 | `5-estoque.json` | Posição de estoque, com um material abaixo do mínimo e a reserva da OP pendente |
| 6 | `6-pedidos.json` | 10 pedidos: pendentes (um com falta de material), um atendido e um cancelado |
| 7 | `7-ordens_producao.json` | 2 OPs: uma concluída (300 un.) e uma pendente em *A programar* |

Os demais pedidos pendentes servem para gerar novas OPs no próprio sistema, marcando-os na tela **Pedidos** e
clicando em **Gerar OP**.

### Fluxo de produção

1. **Pedidos** — marque pedidos pendentes da mesma linha e clique em **Gerar OP**. O sistema calcula a necessidade de
   material com perda; se o saldo livre cobrir, cria a OP e **reserva o estoque**. Se faltar, mostra o que falta.
2. **Ordens de Produção** — arraste a OP da coluna *A programar* para um dia de uma máquina do mesmo tipo de linha
   (Regular ou Natal) no quadro semanal. O sistema confere a capacidade da máquina naquele dia e calcula a data prevista
   de término.
3. **Produção** — clique em **Iniciar Produção** (exige recursos disponíveis e **baixa o estoque**), registre paradas
   quando necessário e finalize com **Concluir Programação**. Os pedidos da OP passam a *atendido*. Quando a máquina
   atinge as horas de capacidade do dia, a produção **pausa sozinha** e o restante fica para o dia seguinte, quando o
   técnico clica em **Retomar Produção**.
4. **Recursos** — cada máquina é uma linha do quadro. Colocar a máquina em manutenção deixa a linha cinza e bloqueia
   novas OPs e o início da produção (se houver OP rodando, a parada é registrada automaticamente). Ativar a máquina
   libera a linha de novo, mesmo que já exista outra máquina ativa do mesmo tipo.

---

## Arquivos JSON

Todos os dados entram no sistema pelos **botões de importação** das telas: o usuário envia um arquivo `.json` ou
`.txt` com conteúdo JSON, o sistema valida, mostra uma prévia e grava no banco. Registros com código já existente são
**atualizados**; códigos novos são **criados**. A importação é **tudo ou nada**: se um registro tiver erro, nada é
gravado.

A exceção é o `ordens_producao.json`: ele **só adiciona OPs** e nunca altera as que já estão no sistema, para não
desfazer o quadro. Se o número de uma OP do arquivo já existir, ela entra com o próximo número livre (a prévia avisa).
Se um pedido do arquivo já estiver numa OP do sistema, a importação é recusada.

| # | Arquivo | Conteúdo | Tela de importação |
|:-:|---|---|---|
| 1 | `recursos.json` | Máquinas, postos e equipes, com capacidade diária | Recursos |
| 2 | `materiais.json` | Matérias-primas, componentes e embalagens | Estoque |
| 3 | `produtos.json` | Produtos acabados e roteiro de fabricação | Estoque |
| 4 | `estrutura_produtos.json` | Lista de materiais de cada produto (com perda) | Estoque |
| 5 | `estoque.json` | Posição de estoque de cada material | Estoque |
| 6 | `pedidos.json` | Pedidos de clientes | Pedidos |
| 7 | `ordens_producao.json` | Ordens de produção | Ordens de Produção |

### Convenções gerais

| Item | Regra |
|---|---|
| **Formato** | JSON válido, UTF-8. A raiz de cada arquivo é um **array de objetos**. |
| **Nomes de campos** | Minúsculos, sem acentos, em `snake_case`, exatamente como descritos abaixo. |
| **Códigos** | Texto com prefixo fixo e zeros à esquerda: `P001`, `M001`, `R01`, `PED-0001`, `OP-0001`. Únicos no arquivo. |
| **Datas** | Texto no formato ISO `AAAA-MM-DD` (ex.: `"2026-11-30"`). |
| **Números** | Sem aspas; decimais com ponto (ex.: `2.5`). Quantidades nunca negativas. |
| **Valores ausentes** | `null`, apenas nos campos opcionais. |
| **Valores de domínio** | Apenas os valores listados em cada campo, escritos exatamente como indicado. |

### Ordem de importação

Cada arquivo referencia códigos de outros. Um código que ainda não existe no banco faz a importação ser recusada,
por isso importe nesta ordem:

```mermaid
flowchart LR
    R[1 · recursos] --> P[3 · produtos]
    M[2 · materiais] --> E[4 · estrutura_produtos]
    P --> E
    M --> S[5 · estoque]
    P --> PE[6 · pedidos]
    PE --> OP[7 · ordens_producao]
    P --> OP
```

---

### 1. `recursos.json`

Recursos produtivos (máquinas, postos de trabalho, equipes) e sua capacidade diária. Base da verificação de
capacidade e do bloqueio de produção quando um recurso não está disponível.

> 🏭 **Cada máquina é uma linha de produção.** Recursos com `tipo: "maquina"` viram as linhas do quadro de Ordens de
> Produção, e o campo `linha` diz se a máquina recebe OPs Regulares ou de Natal. Pode haver mais de uma máquina do
> mesmo tipo, cada uma com sua capacidade. Máquinas em `manutencao` ou `inativo` aparecem em cinza no quadro, sem
> aceitar OPs.

| Campo | Tipo | Obrigatório | Regra / valores |
|---|---|:-:|---|
| `codigo` | string | ✅ | Formato `R00`. Único. |
| `descricao` | string | ✅ | Nome do recurso. |
| `tipo` | string | ✅ | `maquina` · `posto_manual` · `equipe` |
| `capacidade_horas_dia` | número | ✅ | Horas produtivas por dia (> 0 e ≤ 24). |
| `status` | string | ✅ | `disponivel` · `manutencao` · `inativo` |
| `linha` ⭐ | string | ✅ | `regular` · `natal` — campo extra ([ver justificativa](#campos-extras-adotados)). |

```json
[
  {
    "codigo": "R01",
    "descricao": "Temperadeira T-01",
    "tipo": "maquina",
    "capacidade_horas_dia": 12,
    "status": "disponivel",
    "linha": "regular"
  },
  {
    "codigo": "R05",
    "descricao": "Moldadora Especial 300g",
    "tipo": "maquina",
    "capacidade_horas_dia": 8,
    "status": "manutencao",
    "linha": "natal"
  }
]
```

---

### 2. `materiais.json`

Matérias-primas, componentes e embalagens consumidos na fabricação.

| Campo | Tipo | Obrigatório | Regra / valores |
|---|---|:-:|---|
| `codigo` | string | ✅ | Formato `M000`. Único. |
| `descricao` | string | ✅ | Nome do material. |
| `tipo` | string | ✅ | `materia_prima` · `componente` · `embalagem` |
| `unidade_medida` | string | ✅ | `UN` · `KG` · `G` · `M` · `M2` · `L` |
| `prazo_reposicao_dias` | inteiro | ➖ | Dias para repor o material; `null` se desconhecido. |

```json
[
  {
    "codigo": "M001",
    "descricao": "Massa de cacau",
    "tipo": "materia_prima",
    "unidade_medida": "KG",
    "prazo_reposicao_dias": 7
  },
  {
    "codigo": "M009",
    "descricao": "Embalagem especial de Natal 300g",
    "tipo": "embalagem",
    "unidade_medida": "UN",
    "prazo_reposicao_dias": 18
  }
]
```

---

### 3. `produtos.json`

Produtos acabados que a ChocoVale fabrica e vende, com o roteiro de fabricação (recursos usados e tempo por unidade).
A **linha do produto** é a linha dos recursos do seu roteiro.

| Campo | Tipo | Obrigatório | Regra / valores |
|---|---|:-:|---|
| `codigo` | string | ✅ | Formato `P000`. Único. |
| `descricao` | string | ✅ | Nome do produto. |
| `unidade_medida` | string | ✅ | `UN` · `CJ` · `KG` · `M` · `L` |
| `lote_minimo` | inteiro | ✅ | Menor quantidade produzível (≥ 1). |
| `ativo` | booleano | ✅ | `true` se o produto está em linha de produção. |
| `roteiro` | array | ✅ | Etapas de fabricação (ao menos uma). |
| `roteiro[].sequencia` | inteiro | ✅ | Ordem da etapa (1, 2, 3…). |
| `roteiro[].recurso` | string | ✅ | Código de um recurso de `recursos.json`. |
| `roteiro[].tempo_unitario_min` | número | ✅ | Minutos do recurso por unidade (> 0). |

```json
[
  {
    "codigo": "P001",
    "descricao": "Barra de Chocolate ao Leite Padrão 100g",
    "unidade_medida": "UN",
    "lote_minimo": 40,
    "ativo": true,
    "roteiro": [
      { "sequencia": 1, "recurso": "R01", "tempo_unitario_min": 0.5 },
      { "sequencia": 2, "recurso": "R02", "tempo_unitario_min": 0.8 },
      { "sequencia": 3, "recurso": "R03", "tempo_unitario_min": 0.3 }
    ]
  },
  {
    "codigo": "P003",
    "descricao": "Barra de Chocolate com Avelã Tamanho Família Edição de Natal 300g",
    "unidade_medida": "UN",
    "lote_minimo": 25,
    "ativo": true,
    "roteiro": [
      { "sequencia": 1, "recurso": "R04", "tempo_unitario_min": 1.2 },
      { "sequencia": 2, "recurso": "R05", "tempo_unitario_min": 1.5 },
      { "sequencia": 3, "recurso": "R06", "tempo_unitario_min": 0.6 }
    ]
  }
]
```

> ⚠️ Todos os recursos do roteiro precisam ser da **mesma linha**.

---

### 4. `estrutura_produtos.json`

Lista de materiais (um nível) de cada produto: quanto de cada material é consumido para fabricar **uma unidade**.
É a base do cálculo de necessidades.

| Campo | Tipo | Obrigatório | Regra / valores |
|---|---|:-:|---|
| `produto` | string | ✅ | Código de um produto de `produtos.json`. Um registro por produto. |
| `componentes` | array | ✅ | Materiais do produto (ao menos um). |
| `componentes[].material` | string | ✅ | Código de um material de `materiais.json`. Não se repete no mesmo produto. |
| `componentes[].quantidade` | número | ✅ | Quantidade por unidade do produto (> 0), na unidade do material. |
| `componentes[].perda_percentual` | número | ➖ | Perda no processo (0 a 100); `null` ou ausente = 0. |

**Cálculo da necessidade de cada material:**

```
necessidade = quantidade a produzir × quantidade × (1 + perda_percentual / 100)
```

```json
[
  {
    "produto": "P001",
    "componentes": [
      { "material": "M001", "quantidade": 0.035, "perda_percentual": 3 },
      { "material": "M004", "quantidade": 0.040, "perda_percentual": 2 },
      { "material": "M005", "quantidade": 0.025, "perda_percentual": 2 },
      { "material": "M008", "quantidade": 1, "perda_percentual": null }
    ]
  }
]
```

---

### 5. `estoque.json`

Posição de estoque de cada material na data de referência. Base da verificação de faltas.

| Campo | Tipo | Obrigatório | Regra / valores |
|---|---|:-:|---|
| `material` | string | ✅ | Código de um material de `materiais.json`. Um registro por material. |
| `quantidade_disponivel` | número | ✅ | Quantidade física em estoque (≥ 0). |
| `quantidade_reservada` | número | ✅ | Quantidade já comprometida com ordens abertas (≥ 0 e ≤ disponível). |
| `estoque_minimo` | número | ✅ | Nível de segurança (≥ 0). |
| `data_atualizacao` | data | ✅ | Data da posição, `AAAA-MM-DD`. |

```
saldo livre = quantidade_disponivel − quantidade_reservada
```

```json
[
  {
    "material": "M001",
    "quantidade_disponivel": 1840,
    "quantidade_reservada": 920,
    "estoque_minimo": 300,
    "data_atualizacao": "2026-11-20"
  }
]
```

---

### 6. `pedidos.json`

Pedidos de clientes. **Cada pedido refere-se a um único produto.**

| Campo | Tipo | Obrigatório | Regra / valores |
|---|---|:-:|---|
| `numero` | string | ✅ | Formato `PED-0000`. Único. |
| `cliente` | string | ✅ | Nome do cliente (fictício). |
| `produto` | string | ✅ | Código de um produto **ativo** de `produtos.json`. |
| `quantidade` | inteiro | ✅ | Quantidade pedida (> 0 e **≥ `lote_minimo` do produto**). |
| `data_pedido` | data | ✅ | Data de recebimento do pedido. |
| `data_entrega` | data | ✅ | Prazo de entrega prometido (≥ `data_pedido`). |
| `prioridade` | string | ✅ | `alta` · `normal` · `baixa` |
| `status` | string | ✅ | `pendente` · `em_producao` · `atendido` · `cancelado` |

```json
[
  {
    "numero": "PED-0001",
    "cliente": "Empório Nobre",
    "produto": "P001",
    "quantidade": 1200,
    "data_pedido": "2026-11-10",
    "data_entrega": "2026-12-05",
    "prioridade": "alta",
    "status": "pendente"
  }
]
```

> 💡 Um cliente que quer dois produtos diferentes gera **dois pedidos**. Se os produtos forem da mesma linha, os dois
> pedidos podem ser selecionados juntos na tela de Pedidos para gerar uma única OP.

---

### 7. `ordens_producao.json`

Ordens de produção emitidas, em qualquer situação. Base da programação e do acompanhamento.

| Campo | Tipo | Obrigatório | Regra / valores |
|---|---|:-:|---|
| `numero` | string | ✅ | Formato `OP-0000`. Único. |
| `produto` | string | ✅ | Código de um produto de `produtos.json` (em OP consolidada: o item de maior quantidade). |
| `pedido` | string | ➖ | Número do pedido atendido; `null` para ordem para estoque (em OP consolidada: o primeiro de `pedidos`). |
| `prioridade` | string | ✅ | `alta` · `normal` · `baixa` |
| `sequencia_programacao` | inteiro | ✅ | Posição na programação (≥ 1); única entre ordens abertas. |
| `quantidade_planejada` | inteiro | ✅ | Quantidade a produzir (> 0 e ≥ `lote_minimo`); soma dos `itens`. |
| `quantidade_produzida` | inteiro | ✅ | Produzido até o momento (≥ 0; 0 enquanto não iniciada); soma dos `itens`. |
| `data_emissao` | data | ✅ | Data de criação da ordem. |
| `data_inicio_prevista` | data | ✅ | Início planejado (≥ `data_emissao`). |
| `data_fim_prevista` | data | ✅ | Término planejado (≥ `data_inicio_prevista`). |
| `data_conclusao` | data | ➖ | Obrigatória quando `status = concluida`; senão `null`. |
| `status` | string | ✅ | `planejada` · `liberada` · `em_producao` · `concluida` · `cancelada` |
| `observacao` | string | ➖ | Texto livre. |
| `linha` ⭐ | string | ➖ | `regular` · `natal` — campo extra. Se ausente, vem da linha dos produtos. |
| `maquina` ⭐ | string | ➖ | Código da máquina (`R00`) em que a OP foi programada — campo extra. `null` em OP `planejada`; se ausente numa OP programada, vai para a primeira máquina disponível do seu tipo de linha. |
| `pedidos` ⭐ | array de string | ➖ | Todos os pedidos consolidados na OP (vazio para ordem para estoque) — campo extra. Se ausente, vira `[pedido]`. |
| `itens` ⭐ | array | ➖ | Produtos da OP — campo extra. Se ausente, vira um item com `produto` e as quantidades da OP. |
| `itens[].produto` | string | ✅ | Código de um produto da mesma linha da OP. |
| `itens[].quantidade_planejada` | inteiro | ✅ | ≥ `lote_minimo` do produto. |
| `itens[].quantidade_produzida` | inteiro | ✅ | ≥ 0. |

```json
[
  {
    "numero": "OP-0001",
    "produto": "P001",
    "pedido": "PED-0001",
    "prioridade": "alta",
    "sequencia_programacao": 1,
    "quantidade_planejada": 1840,
    "quantidade_produzida": 0,
    "data_emissao": "2026-11-18",
    "data_inicio_prevista": "2026-11-23",
    "data_fim_prevista": "2026-11-24",
    "data_conclusao": null,
    "status": "liberada",
    "observacao": null,
    "linha": "regular",
    "maquina": "R01",
    "pedidos": ["PED-0001", "PED-0003"],
    "itens": [
      { "produto": "P001", "quantidade_planejada": 1200, "quantidade_produzida": 0 },
      { "produto": "P002", "quantidade_planejada": 640, "quantidade_produzida": 0 }
    ]
  }
]
```

**Ciclo de vida da OP**

```mermaid
stateDiagram-v2
    [*] --> planejada: Gerar OP (reserva estoque)
    planejada --> liberada: arrastada para o quadro
    liberada --> planejada: volta para "A programar"
    liberada --> em_producao: Iniciar Produção (baixa estoque)
    em_producao --> concluida: Concluir Programação
    planejada --> cancelada: cancelar (estorna reserva)
    liberada --> cancelada: cancelar (estorna reserva)
```

---

### Regras de consistência

1. Todo código referenciado (produto, material, recurso, pedido) deve existir no arquivo de origem.
2. Todo produto tem **exatamente um** registro em `estrutura_produtos.json`, e todo material tem **exatamente um**
   registro em `estoque.json`.
3. Pedidos `em_producao` ou `atendido` têm ao menos uma ordem de produção vinculada.
4. O produto de cada pedido vinculado à OP aparece nos `itens` da OP.
5. Ordens `concluida` têm `data_conclusao` preenchida e `quantidade_produzida` > 0; ordens `planejada` ou `liberada`
   têm `quantidade_produzida` = 0.
6. Todas as datas ficam em um período plausível de até 3 meses, coerente com a data de referência do estoque.
7. Uma OP nunca mistura produtos da Linha Regular com produtos da Linha Natal.
8. A `maquina` de uma OP é sempre uma máquina do mesmo tipo de linha da OP.

### Campos extras adotados

O layout da disciplina permite acrescentar campos desde que justificados. Campos extras estão marcados com ⭐ nas
tabelas acima. Nenhum campo do layout foi removido ou renomeado.

#### `recursos.json` — campo `linha`

O layout não liga recurso a linha de produção, mas a fábrica é organizada por linhas (Regular e Natal) e as telas
mostram a linha vinculada a cada recurso.

<table>
<tr>
<th>Antes (layout da disciplina)</th>
<th>Depois (adotado)</th>
</tr>
<tr>
<td>

```json
{
  "codigo": "R01",
  "descricao": "Temperadeira T-01",
  "tipo": "maquina",
  "capacidade_horas_dia": 12,
  "status": "disponivel"
}
```

</td>
<td>

```json
{
  "codigo": "R01",
  "descricao": "Temperadeira T-01",
  "tipo": "maquina",
  "capacidade_horas_dia": 12,
  "status": "disponivel",
  "linha": "regular"
}
```

</td>
</tr>
</table>

#### `ordens_producao.json` — campos `linha`, `maquina`, `pedidos` e `itens`

- `linha`: identifica o tipo de linha da OP (Regular ou Natal); uma OP nunca mistura linhas.
- `maquina`: máquina em que a OP foi programada. Pode haver mais de uma máquina do mesmo tipo de linha, e o quadro e
  a capacidade são calculados por máquina. Fica `null` enquanto a OP está "A programar".
- `pedidos`: uma OP pode consolidar vários pedidos da mesma linha; o campo `pedido` comporta apenas um.
- `itens`: uma OP consolidada pode conter mais de um produto da mesma linha; o campo `produto` comporta apenas um.

Os campos originais continuam preenchidos: `pedido` recebe o primeiro pedido da lista, `produto` recebe o produto de
maior quantidade, e `quantidade_planejada`/`quantidade_produzida` recebem a soma dos itens.

<table>
<tr>
<th>Antes (layout da disciplina)</th>
<th>Depois (adotado)</th>
</tr>
<tr>
<td>

```json
{
  "numero": "OP-0001",
  "produto": "P001",
  "pedido": "PED-0001",
  "prioridade": "alta",
  "sequencia_programacao": 1,
  "quantidade_planejada": 1200,
  "quantidade_produzida": 0,
  "data_emissao": "2026-11-18",
  "data_inicio_prevista": "2026-11-23",
  "data_fim_prevista": "2026-11-24",
  "data_conclusao": null,
  "status": "liberada",
  "observacao": null
}
```

</td>
<td>

```json
{
  "numero": "OP-0001",
  "produto": "P001",
  "pedido": "PED-0001",
  "prioridade": "alta",
  "sequencia_programacao": 1,
  "quantidade_planejada": 1840,
  "quantidade_produzida": 0,
  "data_emissao": "2026-11-18",
  "data_inicio_prevista": "2026-11-23",
  "data_fim_prevista": "2026-11-24",
  "data_conclusao": null,
  "status": "liberada",
  "observacao": null,
  "linha": "regular",
  "maquina": "R01",
  "pedidos": ["PED-0001", "PED-0003"],
  "itens": [
    {
      "produto": "P001",
      "quantidade_planejada": 1200,
      "quantidade_produzida": 0
    },
    {
      "produto": "P002",
      "quantidade_planejada": 640,
      "quantidade_produzida": 0
    }
  ]
}
```

</td>
</tr>
</table>

---

## Telas

Telas do sistema com os [dados de teste](#dados-de-teste) importados e as OPs já em produção.

### Visão Geral

![Visão Geral](docs/telas/visao-geral.png)

### Pedidos

![Pedidos](docs/telas/pedidos.png)

### Ordens de Produção

![Ordens de Produção](docs/telas/ordens.png)

### Estoque

![Estoque](docs/telas/estoque.png)

### Recursos

![Recursos](docs/telas/recursos.png)

### Produção

![Produção](docs/telas/producao.png)
