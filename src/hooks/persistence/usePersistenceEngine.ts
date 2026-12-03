
import { useState, useEffect, useCallback } from 'react';
import { logger } from '@/utils/logger';

export type StorageType = 'localStorage' | 'sessionStorage' | 'indexedDB';

export interface PersistenceConfig {
  key: string;
  storageType: StorageType;
  defaultValue?: unknown;
  ttl?: number; // Time to live in milliseconds
  compress?: boolean;
}

export function usePersistenceEngine<T>(config: PersistenceConfig) {
  const [data, setData] = useState<T>(config.defaultValue as T);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const clearData = useCallback(async () => {
    try {
      if (config.storageType === 'localStorage') {
        localStorage.removeItem(config.key);
      } else if (config.storageType === 'sessionStorage') {
        sessionStorage.removeItem(config.key);
      }
      setData(config.defaultValue as T);
      logger.debug("Données supprimées de persistence", { key: config.key });
    } catch (err) {
      logger.error("Erreur lors de la suppression de persistence", { key: config.key, err });
      setError(err instanceof Error ? err.message : 'Erreur de suppression');
    }
  }, [config.key, config.storageType, config.defaultValue]);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      let storedData: string | null = null;
      
      if (config.storageType === 'localStorage') {
        storedData = localStorage.getItem(config.key);
      } else if (config.storageType === 'sessionStorage') {
        storedData = sessionStorage.getItem(config.key);
      }

      if (storedData) {
        const parsed = JSON.parse(storedData);
        
        // Vérifier l'expiration si TTL est configuré
        if (config.ttl && parsed.timestamp) {
          const isExpired = Date.now() - parsed.timestamp > config.ttl;
          if (isExpired) {
            await clearData();
            setData(config.defaultValue as T);
            return;
          }
          setData(parsed.data);
        } else {
          setData(parsed);
        }
      } else {
        setData(config.defaultValue as T);
      }
    } catch (err) {
      logger.error("Erreur lors du chargement de persistence", { key: config.key, err });
      setError(err instanceof Error ? err.message : 'Erreur de chargement');
      setData(config.defaultValue as T);
    } finally {
      setIsLoading(false);
    }
  }, [config.key, config.storageType, config.ttl, config.defaultValue, clearData]);

  // Charger les données au démarrage
  useEffect(() => {
    void loadData();
  }, [loadData]);

  const saveData = useCallback(async (newData: T) => {
    try {
      setError(null);
      
      const dataToSave = config.ttl 
        ? { data: newData, timestamp: Date.now() }
        : newData;

      const serialized = JSON.stringify(dataToSave);

      if (config.storageType === 'localStorage') {
        localStorage.setItem(config.key, serialized);
      } else if (config.storageType === 'sessionStorage') {
        sessionStorage.setItem(config.key, serialized);
      }

      setData(newData);
      logger.debug("Données sauvegardées en persistence", { key: config.key });
    } catch (err) {
      logger.error("Erreur lors de la sauvegarde de persistence", { key: config.key, err });
      setError(err instanceof Error ? err.message : 'Erreur de sauvegarde');
    }
  }, [config.key, config.storageType, config.ttl]);

  return {
    data,
    isLoading,
    error,
    saveData,
    clearData,
    loadData
  };
}
