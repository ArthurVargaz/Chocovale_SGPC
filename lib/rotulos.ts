import type {
  Linha,
  Prioridade,
  StatusOrdem,
  StatusRecurso,
  TipoMaterial,
  TipoRecurso,
} from "@prisma/client";

export const LINHAS: Record<Linha, string> = {
  regular: "Linha Regular",
  natal: "Linha Natal",
};

export const TIPOS_RECURSO: Record<TipoRecurso, string> = {
  maquina: "máquina",
  posto_manual: "posto manual",
  equipe: "equipe",
};

export const STATUS_RECURSO: Record<StatusRecurso, string> = {
  disponivel: "Disponível",
  manutencao: "Em manutenção",
  inativo: "Inativo",
};

export const TIPOS_MATERIAL: Record<TipoMaterial, string> = {
  materia_prima: "Matéria-prima",
  componente: "Componente",
  embalagem: "Embalagem",
};

export const PRIORIDADES: Record<Prioridade, string> = {
  alta: "Alta",
  normal: "Normal",
  baixa: "Baixa",
};

export const STATUS_ORDEM: Record<StatusOrdem, string> = {
  planejada: "A programar",
  liberada: "Programada",
  em_producao: "Em produção",
  concluida: "Concluída",
  cancelada: "Cancelada",
};
