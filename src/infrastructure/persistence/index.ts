export {
  closeDatabase,
  openAllergenOpsDatabase,
  requestResult,
  STORE_NAMES,
  transactionResult
} from "./database";
export {
  createWorkspaceBackup,
  restoreWorkspaceBackup,
  type WorkspaceBackup,
  type BackupSummary
} from "./backup";
export {
  AuditRepository,
  CrossContactRepository,
  IngredientRepository,
  RecipeRepository,
  type AuditEvent as PersistenceAuditEvent
} from "./repositories";

export { initializeLegacyAuditChain, verifyAuditChain, type AuditIntegrityReport } from "./audit-integrity";
export { hasOperators, createFirstAdministrator, authenticateOperator, listOperators, addOperator, setOperatorDisabled, type LocalOperator, type OperatorIdentity, type OperatorRole } from "./operators";
export { clearOperatorSession, establishOperatorSession, getCurrentOperatorId, getOperatorSession, requireOperator } from "./operator-session";
export { createVaultVerifier, unlockVaultKey, encryptVaultRecord, decryptVaultRecord, hmacAuditPayload, verifyAuditPayload, type VaultEnvelope } from "./vault-crypto";
