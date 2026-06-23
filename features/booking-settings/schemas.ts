import { z } from "zod";

const timeRe = /^([01]\d|2[0-3]):[0-5]\d$/;
const timeField = z.string().regex(timeRe, "Horário inválido").nullable();

export const dayConfigSchema = z
  .object({
    weekday: z.number().int().min(0).max(6),
    is_open: z.boolean(),
    block1_start: timeField,
    block1_end: timeField,
    block2_start: timeField,
    block2_end: timeField,
  })
  .superRefine((d, ctx) => {
    if (!d.is_open) return;
    if (!d.block1_start || !d.block1_end) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Defina o horário do dia aberto" });
      return;
    }
    if (d.block1_start >= d.block1_end) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Início deve ser antes do fim (bloco 1)" });
    }
    const hasB2 = Boolean(d.block2_start || d.block2_end);
    if (hasB2) {
      if (!d.block2_start || !d.block2_end) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Bloco 2 incompleto" });
      } else {
        if (d.block2_start >= d.block2_end) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Início deve ser antes do fim (bloco 2)" });
        }
        if (d.block1_end && d.block2_start < d.block1_end) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Bloco 2 deve começar após o bloco 1" });
        }
      }
    }
  });

export const bookingConfigSchema = z.object({
  days: z.array(dayConfigSchema).length(7),
  max_advance_days: z.number().int().min(1).max(365),
});

export type BookingConfigInput = z.infer<typeof bookingConfigSchema>;
