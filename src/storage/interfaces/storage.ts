import type {
  User,
  EncryptedVault,
  Session,
  Device,
  CreateUserInput,
  SaveVaultInput,
  UpdateVaultInput,
  SessionInput,
  RecoveryDataInput,
  RecoveryData,
  MfaData,
} from "@/src/storage/types";

export interface StorageAdapter {
  createUser(data: CreateUserInput): Promise<User>;
  getUserByEmail(email: string): Promise<User | null>;
  getUserById(userId: string): Promise<User | null>;
  updateUser(userId: string, data: Partial<Pick<User, "authVerifier" | "salt" | "publicKey" | "encryptedMasterKey">>): Promise<void>;

  saveVault(data: SaveVaultInput): Promise<EncryptedVault>;
  loadVault(userId: string): Promise<EncryptedVault | null>;
  updateVault(data: UpdateVaultInput): Promise<void>;
  deleteVault(vaultId: string): Promise<void>;

  createSession(data: SessionInput): Promise<Session>;
  getSession(sessionId: string): Promise<Session | null>;
  revokeSession(sessionId: string): Promise<void>;
  listDevices(userId: string): Promise<Device[]>;

  saveRecoveryData(data: RecoveryDataInput): Promise<void>;
  getRecoveryData(userId: string): Promise<RecoveryData | null>;

  getMfaData(userId: string): Promise<MfaData | null>;
  setMfaData(userId: string, data: MfaData): Promise<void>;
  clearMfaData(userId: string): Promise<void>;
}
