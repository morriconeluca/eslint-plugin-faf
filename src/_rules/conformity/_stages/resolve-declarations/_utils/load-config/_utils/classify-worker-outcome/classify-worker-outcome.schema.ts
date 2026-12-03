import { z } from 'zod';

const valueMessageSchema = z.object({
  kind: z.literal('value'),
  loadedFiles: z.array(z.string()),
  value: z.unknown(),
});

const optionalLoadedFiles = z.array(z.string()).optional();

export const workerMessageSchema = z
  .discriminatedUnion('kind', [
    z.object({
      kind: z.literal('clone-error'),
      loadedFiles: optionalLoadedFiles,
      message: z.unknown().optional(),
    }),
    z.object({
      error: z.unknown().optional(),
      kind: z.literal('error'),
      loadedFiles: optionalLoadedFiles,
    }),
    z.object({
      kind: z.literal('function'),
      loadedFiles: optionalLoadedFiles,
    }),
    z.object({
      kind: z.literal('missing'),
      loadedFiles: optionalLoadedFiles,
    }),
    z.object({
      kind: z.literal('thenable'),
      loadedFiles: optionalLoadedFiles,
    }),
    valueMessageSchema,
  ])
  .refine((payload) => payload.kind !== 'value' || 'value' in payload);

export const workerErrorSchema = z.object({
  code: z.string().optional().catch(undefined),
  message: z.string().optional().catch(undefined),
});
