export const DOCUMENT_LINKS = {
  base: "/documents",
  byId: (id: string) => `/documents/${id}`,
  chunks: (id: string) => `/documents/${id}/chunks`,
  alerts: (id: string) => `/documents/${id}/alerts`,
  ask: (id: string) => `/documents/${id}/ask`,
} as const;
