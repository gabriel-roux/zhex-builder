/**
 * Concurrency Limits - Limites de concorrência por fase
 * Controla fan-out inteligente para evitar timeouts e reduzir custo
 */

export const CONCURRENCY_LIMITS = {
  ROOT_STRUCTURE: 4,      // Configs podem ser paralelas
  BACKEND_MODULES: 3,     // Módulos em paralelo
  FRONTEND_PAGES: 2,      // Páginas em paralelo (contexto pesado)
  FRONTEND_COMPONENTS: 4, // Componentes de seção (contexto leve)
  UI_PRIMITIVES: 2,       // Primitives em paralelo (contexto médio)
  UI_COMPONENTS: 2,       // Componentes complexos (contexto pesado)
} as const;

