
import { useState, useCallback } from 'react';
import { usePersistenceEngine } from './usePersistenceEngine';
import { logger } from '@/utils/logger';

export interface CacheEntry<T> {
  data: T;
  timestamp: number;
  version: string;
}

export interface CacheConfig {
  key: string;
  ttl: number;
  version: string;
}

export function useEnhancedDataCache<T>(config: CacheConfig) {
  const [isRefreshing, setIsRefreshing] = useState(false);
  
  const {
    data: cacheEntry,
    isLoading,
    error,
    saveData: saveCacheEntry,
    clearData: clearCache
  } = usePersistenceEngine<CacheEntry<T> | null>({
    key: `cache.${config.key}`,
    storageType: 'localStorage',
    defaultValue: null,
    ttl: config.ttl,
  });

  // Vérifier si le cache est valide
  const isCacheValid = useCallback(() => {
    if (!cacheEntry) return false;
    
    const isVersionValid = cacheEntry.version === config.version;
    const isNotExpired = Date.now() - cacheEntry.timestamp < config.ttl;
    
    return isVersionValid && isNotExpired;
  }, [cacheEntry, config.version, config.ttl]);

  // Sauvegarder des données dans le cache
  const setCachedData = useCallback((data: T) => {
    const entry: CacheEntry<T> = {
      data,
      timestamp: Date.now(),
      version: config.version,
    };
    saveCacheEntry(entry);
  }, [config.version, saveCacheEntry]);

  // Obtenir les données du cache si valides
  const getCachedData = useCallback((): T | null => {
    if (isCacheValid() && cacheEntry) {
      return cacheEntry.data;
    }
    return null;
  }, [isCacheValid, cacheEntry]);

  // Rafraîchir les données avec une fonction de fetch
  const refreshData = useCallback(async (fetchFn: () => Promise<T>) => {
    setIsRefreshing(true);
    try {
      const freshData = await fetchFn();
      setCachedData(freshData);
      return freshData;
    } catch (err) {
      logger.error("Erreur lors du rafraîchissement du cache", { key: config.key, err });
      throw err;
    } finally {
      setIsRefreshing(false);
    }
  }, [config.key, setCachedData]);

  // Obtenir des données (cache ou fetch)
  const getData = useCallback(async (fetchFn: () => Promise<T>): Promise<T> => {
    const cached = getCachedData();
    if (cached) {
      logger.debug("Données trouvées en cache", { key: config.key });
      return cached;
    }

    logger.debug("Cache manquant/expiré, récupération", { key: config.key });
    return refreshData(fetchFn);
  }, [config.key, getCachedData, refreshData]);

  // Invalidation du cache
  const invalidateCache = useCallback(() => {
    logger.info("Invalidation du cache", { key: config.key });
    clearCache();
  }, [config.key, clearCache]);

  return {
    getCachedData,
    setCachedData,
    getData,
    refreshData,
    invalidateCache,
    isCacheValid: isCacheValid(),
    isLoading,
    isRefreshing,
    error
  };
}
