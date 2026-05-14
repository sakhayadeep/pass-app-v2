import { z } from "zod";

export const emailSchema = z.string().email().max(255);

export const authVerifierSchema = z.string().min(1).max(512);

export const publicKeySchema = z.string().max(1024);

export const encryptedMasterKeySchema = z.string().max(4096);

export const saltSchema = z.string().min(1).max(128);

export const createUserSchema = z.object({
  email: emailSchema,
  authVerifier: authVerifierSchema,
  salt: saltSchema,
  publicKey: publicKeySchema,
  encryptedMasterKey: encryptedMasterKeySchema,
});

export const saveVaultSchema = z.object({
  userId: z.string().uuid(),
  encryptedVault: z.string(),
  vaultVersion: z.number().int().positive(),
});

export const updateVaultSchema = z.object({
  vaultId: z.string().uuid(),
  encryptedVault: z.string(),
  vaultVersion: z.number().int().positive(),
});

export const sessionInputSchema = z.object({
  userId: z.string().uuid(),
  deviceId: z.string().min(1),
  token: z.string().min(1),
  expiresAt: z.string().datetime(),
});

export const recoveryDataSchema = z.object({
  userId: z.string().uuid(),
  encryptedRecoveryData: z.string().min(1),
});
