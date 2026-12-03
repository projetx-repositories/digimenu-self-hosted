
import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/utils/logger';

interface ValidationResult {
  valid: boolean;
  errors?: string[];
}

export function useServerValidation() {
  const [isValidating, setIsValidating] = useState(false);

  const validateOrder = async (orderData: Record<string, unknown>): Promise<ValidationResult> => {
    setIsValidating(true);
    
    try {
      const { data, error } = await supabase.functions.invoke('validate-order', {
        body: orderData
      });

      if (error) {
        logger.error('Server validation error', { error });
        return { valid: false, errors: ['Erreur de validation serveur'] };
      }

      return data as ValidationResult;
    } catch (error) {
      logger.error('Server validation exception', { error });
      return { valid: false, errors: ['Erreur de validation serveur'] };
    } finally {
      setIsValidating(false);
    }
  };

  return {
    validateOrder,
    isValidating
  };
}
