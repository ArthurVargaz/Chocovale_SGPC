-- AlterTable
ALTER TABLE "ordens_producao" ADD COLUMN     "maquina" TEXT;

-- AddForeignKey
ALTER TABLE "ordens_producao" ADD CONSTRAINT "ordens_producao_maquina_fkey" FOREIGN KEY ("maquina") REFERENCES "recursos"("codigo") ON DELETE SET NULL ON UPDATE CASCADE;
