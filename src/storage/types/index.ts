export interface User {
  id: string;
  email: string;
  authVerifier: string;
  salt: string;
  publicKey: string;
  encryptedMasterKey: string;
  createdAt: string;
  updatedAt: string;
}

export interface EncryptedVault {
  id: string;
  userId: string;
  encryptedVault: string;
  vaultVersion: number;
  updatedAt: string;
}

export interface Session {
  id: string;
  userId: string;
  deviceId: string;
  token: string;
  expiresAt: string;
  createdAt: string;
}

export interface Device {
  id: string;
  userId: string;
  name: string;
  lastUsed: string;
  createdAt: string;
}

export interface RecoveryData {
  userId: string;
  encryptedRecoveryData: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateUserInput {
  email: string;
  authVerifier: string;
  salt: string;
  publicKey: string;
  encryptedMasterKey: string;
}

export interface SaveVaultInput {
  userId: string;
  encryptedVault: string;
  vaultVersion: number;
}

export interface UpdateVaultInput {
  vaultId: string;
  encryptedVault: string;
  vaultVersion: number;
}

export interface SessionInput {
  userId: string;
  deviceId: string;
  token: string;
  expiresAt: string;
}

export interface MfaData {
  userId: string;
  secret: string;
  enabled: boolean;
  backupCodes: string[];
  createdAt: string;
  updatedAt: string;
}

export interface RecoveryDataInput {
  userId: string;
  encryptedRecoveryData: string;
}
