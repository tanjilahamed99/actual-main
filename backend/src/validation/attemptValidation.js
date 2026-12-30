// src/validation/attemptValidation.js
const { z } = require("zod");

// ── Student → POST /api/writing/:testNumber/submit ──
const submitAttemptSchema = z.object({
  testId: z.string().optional(),
  testNumber: z.number(),
  testTitle: z.string().optional(),
  answers: z
    .array(
      z.object({
        partIndex: z.number(),
        label: z.string().max(100),
        prompt: z.string().max(5000).optional(),
        minWords: z.number().optional(),
        answer: z.string().max(20000),
        wordCount: z.number().optional(),
      }),
    )
    .min(1)
    .max(2),
});

// ── Admin → PUT /api/admin/writing/attempts/:id/mark ──
const criterionSchema = z
  .object({
    band: z.number().min(0).max(9).nullable().optional(),
    comment: z.string().optional(),
  })
  .optional();

const markPartSchema = z.object({
  partIndex: z.number(),
  TA: criterionSchema,
  CC: criterionSchema,
  LR: criterionSchema,
  GRA: criterionSchema,
  overallBand: z.number().min(0).max(9).multipleOf(0.5), // the part band
  feedback: z.string().max(5000).optional(),
});

const markAttemptSchema = z.object({
  marks: z.array(markPartSchema).min(1).max(2),
  generalFeedback: z.string().optional(),
});

module.exports = { submitAttemptSchema, markAttemptSchema };