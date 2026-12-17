import type { MetadataRoute } from 'next';

// Robôs liberados (requisito para rodar anúncio na Meta). O mesmo conteúdo para pessoa e robô.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/' } };
}
