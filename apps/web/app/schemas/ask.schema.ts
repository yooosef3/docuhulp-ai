import { z } from "zod";

export const askSchema = z.object({
  question: z
    .string()
    .trim()
    .min(3, "Ask a slightly longer question")
    .max(500, "Keep the question under 500 characters"),
});

export type AskFormValues = z.infer<typeof askSchema>;
