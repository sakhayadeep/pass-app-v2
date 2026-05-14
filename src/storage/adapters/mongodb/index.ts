import type { StorageAdapter } from "@/src/storage/interfaces/storage";
import {
  createUser,
  getUserByEmail,
  getUserById,
  updateUser,
} from "./users";
import {
  saveVault,
  loadVault,
  updateVault,
  deleteVault,
} from "./vaults";
import {
  createSession,
  getSession,
  revokeSession,
  listDevices,
} from "./sessions";
import {
  saveRecoveryData,
  getRecoveryData,
} from "./recovery";
import {
  getMfaData,
  setMfaData,
  clearMfaData,
} from "./mfa";

export const createMongoAdapter = (): StorageAdapter => ({
  createUser,
  getUserByEmail,
  getUserById,
  updateUser,
  saveVault,
  loadVault,
  updateVault,
  deleteVault,
  createSession,
  getSession,
  revokeSession,
  listDevices,
  saveRecoveryData,
  getRecoveryData,
  getMfaData,
  setMfaData,
  clearMfaData,
});
