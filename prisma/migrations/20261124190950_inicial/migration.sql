-- CreateEnum
CREATE TYPE "Linha" AS ENUM ('regular', 'natal');

-- CreateEnum
CREATE TYPE "TipoRecurso" AS ENUM ('maquina', 'posto_manual', 'equipe');

-- CreateEnum
CREATE TYPE "StatusRecurso" AS ENUM ('disponivel', 'manutencao', 'inativo');

-- CreateEnum
CREATE TYPE "TipoMaterial" AS ENUM ('materia_prima', 'componente', 'embalagem');

-- CreateEnum
CREATE TYPE "Prioridade" AS ENUM ('alta', 'normal', 'baixa');

-- CreateEnum
CREATE TYPE "StatusPedido" AS ENUM ('pendente', 'em_producao', 'atendido', 'cancelado');

-- CreateEnum
CREATE TYPE "StatusOrdem" AS ENUM ('planejada', 'liberada', 'em_producao', 'concluida', 'cancelada');

-- CreateEnum
CREATE TYPE "TipoApontamento" AS ENUM ('inicio', 'parada', 'retomada', 'conclusao');

-- CreateEnum
CREATE TYPE "TipoMovimento" AS ENUM ('importacao', 'reserva', 'estorno', 'baixa');

-- CreateTable
CREATE TABLE "recursos" (
    "codigo" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "tipo" "TipoRecurso" NOT NULL,
    "capacidade_horas_dia" DOUBLE PRECISION NOT NULL,
    "status" "StatusRecurso" NOT NULL,
    "linha" "Linha" NOT NULL,

    CONSTRAINT "recursos_pkey" PRIMARY KEY ("codigo")
);

-- CreateTable
CREATE TABLE "materiais" (
    "codigo" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "tipo" "TipoMaterial" NOT NULL,
    "unidade_medida" TEXT NOT NULL,
    "prazo_reposicao_dias" INTEGER,

    CONSTRAINT "materiais_pkey" PRIMARY KEY ("codigo")
);

-- CreateTable
CREATE TABLE "produtos" (
    "codigo" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "unidade_medida" TEXT NOT NULL,
    "lote_minimo" INTEGER NOT NULL,
    "ativo" BOOLEAN NOT NULL,

    CONSTRAINT "produtos_pkey" PRIMARY KEY ("codigo")
);

-- CreateTable
CREATE TABLE "roteiro" (
    "produto" TEXT NOT NULL,
    "sequencia" INTEGER NOT NULL,
    "recurso" TEXT NOT NULL,
    "tempo_unitario_min" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "roteiro_pkey" PRIMARY KEY ("produto","sequencia")
);

-- CreateTable
CREATE TABLE "estrutura_produtos" (
    "produto" TEXT NOT NULL,
    "material" TEXT NOT NULL,
    "quantidade" DOUBLE PRECISION NOT NULL,
    "perda_percentual" DOUBLE PRECISION,

    CONSTRAINT "estrutura_produtos_pkey" PRIMARY KEY ("produto","material")
);

-- CreateTable
CREATE TABLE "estoque" (
    "material" TEXT NOT NULL,
    "quantidade_disponivel" DOUBLE PRECISION NOT NULL,
    "quantidade_reservada" DOUBLE PRECISION NOT NULL,
    "estoque_minimo" DOUBLE PRECISION NOT NULL,
    "data_atualizacao" DATE NOT NULL,

    CONSTRAINT "estoque_pkey" PRIMARY KEY ("material")
);

-- CreateTable
CREATE TABLE "pedidos" (
    "numero" TEXT NOT NULL,
    "cliente" TEXT NOT NULL,
    "produto" TEXT NOT NULL,
    "quantidade" INTEGER NOT NULL,
    "data_pedido" DATE NOT NULL,
    "data_entrega" DATE NOT NULL,
    "prioridade" "Prioridade" NOT NULL,
    "status" "StatusPedido" NOT NULL,

    CONSTRAINT "pedidos_pkey" PRIMARY KEY ("numero")
);

-- CreateTable
CREATE TABLE "ordens_producao" (
    "numero" TEXT NOT NULL,
    "produto" TEXT NOT NULL,
    "pedido" TEXT,
    "prioridade" "Prioridade" NOT NULL,
    "sequencia_programacao" INTEGER NOT NULL,
    "quantidade_planejada" INTEGER NOT NULL,
    "quantidade_produzida" INTEGER NOT NULL,
    "data_emissao" DATE NOT NULL,
    "data_inicio_prevista" DATE NOT NULL,
    "data_fim_prevista" DATE NOT NULL,
    "data_conclusao" DATE,
    "status" "StatusOrdem" NOT NULL,
    "observacao" TEXT,
    "linha" "Linha" NOT NULL,
    "pedidos" TEXT[],

    CONSTRAINT "ordens_producao_pkey" PRIMARY KEY ("numero")
);

-- CreateTable
CREATE TABLE "itens_ordem" (
    "ordem" TEXT NOT NULL,
    "produto" TEXT NOT NULL,
    "quantidade_planejada" INTEGER NOT NULL,
    "quantidade_produzida" INTEGER NOT NULL,

    CONSTRAINT "itens_ordem_pkey" PRIMARY KEY ("ordem","produto")
);

-- CreateTable
CREATE TABLE "apontamentos" (
    "id" SERIAL NOT NULL,
    "ordem" TEXT NOT NULL,
    "tipo" "TipoApontamento" NOT NULL,
    "data_hora" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "apontamentos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movimentos_estoque" (
    "id" SERIAL NOT NULL,
    "material" TEXT NOT NULL,
    "ordem" TEXT,
    "tipo" "TipoMovimento" NOT NULL,
    "quantidade" DOUBLE PRECISION NOT NULL,
    "data_hora" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "movimentos_estoque_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "roteiro" ADD CONSTRAINT "roteiro_produto_fkey" FOREIGN KEY ("produto") REFERENCES "produtos"("codigo") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roteiro" ADD CONSTRAINT "roteiro_recurso_fkey" FOREIGN KEY ("recurso") REFERENCES "recursos"("codigo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "estrutura_produtos" ADD CONSTRAINT "estrutura_produtos_produto_fkey" FOREIGN KEY ("produto") REFERENCES "produtos"("codigo") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "estrutura_produtos" ADD CONSTRAINT "estrutura_produtos_material_fkey" FOREIGN KEY ("material") REFERENCES "materiais"("codigo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "estoque" ADD CONSTRAINT "estoque_material_fkey" FOREIGN KEY ("material") REFERENCES "materiais"("codigo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pedidos" ADD CONSTRAINT "pedidos_produto_fkey" FOREIGN KEY ("produto") REFERENCES "produtos"("codigo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ordens_producao" ADD CONSTRAINT "ordens_producao_produto_fkey" FOREIGN KEY ("produto") REFERENCES "produtos"("codigo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "itens_ordem" ADD CONSTRAINT "itens_ordem_ordem_fkey" FOREIGN KEY ("ordem") REFERENCES "ordens_producao"("numero") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "itens_ordem" ADD CONSTRAINT "itens_ordem_produto_fkey" FOREIGN KEY ("produto") REFERENCES "produtos"("codigo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "apontamentos" ADD CONSTRAINT "apontamentos_ordem_fkey" FOREIGN KEY ("ordem") REFERENCES "ordens_producao"("numero") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimentos_estoque" ADD CONSTRAINT "movimentos_estoque_material_fkey" FOREIGN KEY ("material") REFERENCES "materiais"("codigo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimentos_estoque" ADD CONSTRAINT "movimentos_estoque_ordem_fkey" FOREIGN KEY ("ordem") REFERENCES "ordens_producao"("numero") ON DELETE SET NULL ON UPDATE CASCADE;
