let unlockedKey: CryptoKey | null = null;

export function setUnlockedVaultKey(key: CryptoKey): void {
  unlockedKey = key;
}

export function getUnlockedVaultKey(): CryptoKey {
  if (!unlockedKey) throw new Error("The local workspace vault is locked.");
  return unlockedKey;
}

export function clearUnlockedVaultKey(): void {
  unlockedKey = null;
}
