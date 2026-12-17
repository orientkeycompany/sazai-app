import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .min(1, "errEmailRequired")
  .email("errEmailInvalid");

export const newPasswordSchema = z
  .string()
  .min(6, "errPasswordShort");

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "errPasswordRequired"),
});

export type LoginValues = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, "errNameRequired"),
    email: emailSchema,
    password: newPasswordSchema,
    confirmPassword: z.string().min(1, "errPasswordMismatch"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "errPasswordMismatch",
    path: ["confirmPassword"],
  });

export type RegisterValues = z.infer<typeof registerSchema>;

export const forgotEmailSchema = z.object({
  email: emailSchema,
});

export type ForgotEmailValues = z.infer<typeof forgotEmailSchema>;

export const resetPasswordSchema = z
  .object({
    password: newPasswordSchema,
    confirmPassword: z.string().min(1, "errPasswordMismatch"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "errPasswordMismatch",
    path: ["confirmPassword"],
  });

export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

export const socialOnboardingSchema = z.object({
  name: z.string().trim().min(2, "errNameRequired"),
  workspace: z.string().trim().min(2, "errWorkspaceRequired"),
});

export type SocialOnboardingValues = z.infer<typeof socialOnboardingSchema>;
