import { z } from 'zod'

/** Mirrors the API rule: 8-72 chars with at least one letter and one number. */
export const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters')
  .refine((v) => new TextEncoder().encode(v).length <= 72, 'Use at most 72 characters')
  .refine((v) => /[A-Za-z]/.test(v), 'Include at least one letter')
  .refine((v) => /\d/.test(v), 'Include at least one number')

export const codeSchema = z
  .string()
  .trim()
  .min(1, 'Code is required')
  .max(40, 'Max 40 characters')
  .regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/, 'Letters, numbers, "-" and "_" only')

/** Optional text field that becomes `null` when empty. */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Max ${max} characters`)
    .transform((v) => (v === '' ? null : v))
