
import { useState, useEffect, useCallback } from 'react';
import { authService } from '@/services/authService';
import { logger } from '@/utils/logger';

export const useClientId = () => {
  const [clientId, setClientId] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const retry = useCallback(() => setRetryCount(count => count + 1), []);

  useEffect(() => {
    let active = true;
    const initializeClientId = async () => {
      setIsLoading(true);
      try {
        logger.info("Initialisation du client ID");
        const id = await authService.ensureAnonymousSession();
        logger.info("Client ID obtenu", { clientId: id });
        if (active) {
          setClientId(id);
          setError(null);
        }
      } catch (error) {
        logger.error("Erreur initialisation client ID", { error });
        if (active) {
          setClientId('');
          setError("Impossible de préparer votre session de commande.");
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };

    initializeClientId();
    return () => { active = false; };
  }, [retryCount]);

  return { clientId, isLoading, error, retry };
};
