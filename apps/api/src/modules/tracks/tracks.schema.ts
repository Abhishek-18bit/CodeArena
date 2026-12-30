import { z } from 'zod';

export const trackSlugParamSchema = z.object({
  slug: z.string().min(1),
});
