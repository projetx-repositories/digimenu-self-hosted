import {
  lazy,
  type ComponentType,
  type LazyExoticComponent,
} from "react";

interface LazyRecoveryStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

export interface LazyRecoveryRuntime {
  storage: LazyRecoveryStorage;
  reload: () => void;
}

const RETRY_KEY_PREFIX = "lazy-module-recovery:";
const DYNAMIC_IMPORT_ERROR_PATTERNS = [
  /failed to fetch dynamically imported module/i,
  /importing a module script failed/i,
  /error loading dynamically imported module/i,
  /loading chunk [\w-]+ failed/i,
];

const defaultRuntime = (): LazyRecoveryRuntime => ({
  storage: window.sessionStorage,
  reload: () => window.location.reload(),
});

const retryKey = (key: string): string => `${RETRY_KEY_PREFIX}${key}`;

export const isDynamicImportError = (error: unknown): boolean => {
  if (!(error instanceof Error)) {
    return false;
  }

  if (error.name === "ChunkLoadError") {
    return true;
  }

  return DYNAMIC_IMPORT_ERROR_PATTERNS.some((pattern) =>
    pattern.test(error.message),
  );
};

export const loadLazyModule = async <T>(
  key: string,
  importer: () => Promise<T>,
  runtime?: LazyRecoveryRuntime,
): Promise<T> => {
  try {
    const loadedModule = await importer();

    try {
      (runtime ?? defaultRuntime()).storage.removeItem(retryKey(key));
    } catch {
      // A successful module load must not fail because storage is unavailable.
    }

    return loadedModule;
  } catch (error) {
    if (!isDynamicImportError(error)) {
      throw error;
    }

    let activeRuntime: LazyRecoveryRuntime;
    try {
      activeRuntime = runtime ?? defaultRuntime();
    } catch {
      throw error;
    }

    const marker = retryKey(key);
    let alreadyRetried: boolean;

    try {
      alreadyRetried = activeRuntime.storage.getItem(marker) === "1";
    } catch {
      throw error;
    }

    if (alreadyRetried) {
      throw error;
    }

    try {
      activeRuntime.storage.setItem(marker, "1");
      activeRuntime.reload();
    } catch {
      throw error;
    }

    return new Promise<T>(() => {
      // Keep Suspense pending while the browser performs the hard reload.
    });
  }
};

export const lazyWithRecovery = <
  T extends ComponentType<Record<string, never>>,
>(
  key: string,
  importer: () => Promise<{ default: T }>,
): LazyExoticComponent<T> => lazy(() => loadLazyModule(key, importer));
