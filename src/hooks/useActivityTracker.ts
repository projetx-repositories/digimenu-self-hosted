
import { useEffect, useCallback, useRef } from 'react';

interface UseActivityTrackerOptions {
  onInactive: () => void;
  timeoutDuration: number; // en millisecondes
  warningDuration?: number; // temps avant déconnexion pour afficher un warning
  onWarning?: () => void;
}

export const useActivityTracker = ({
  onInactive,
  timeoutDuration,
  warningDuration = 60000, // 1 minute avant déconnexion
  onWarning
}: UseActivityTrackerOptions) => {
  const timeoutRef = useRef<NodeJS.Timeout>();
  const warningTimeoutRef = useRef<NodeJS.Timeout>();
  const isActiveRef = useRef(true);

  const resetTimer = useCallback(() => {
    // Nettoyer les timers existants
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    if (warningTimeoutRef.current) {
      clearTimeout(warningTimeoutRef.current);
    }

    // Programmer le warning
    if (onWarning && warningDuration > 0) {
      warningTimeoutRef.current = setTimeout(() => {
        if (isActiveRef.current) {
          onWarning();
        }
      }, timeoutDuration - warningDuration);
    }

    // Programmer la déconnexion
    timeoutRef.current = setTimeout(() => {
      if (isActiveRef.current) {
        onInactive();
      }
    }, timeoutDuration);
  }, [onInactive, timeoutDuration, warningDuration, onWarning]);

  const handleActivity = useCallback(() => {
    resetTimer();
  }, [resetTimer]);

  useEffect(() => {
    const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart', 'click'];
    
    // Ajouter les listeners d'activité
    events.forEach(event => {
      document.addEventListener(event, handleActivity, true);
    });

    // Démarrer le timer
    resetTimer();

    return () => {
      // Nettoyer les listeners
      events.forEach(event => {
        document.removeEventListener(event, handleActivity, true);
      });
      
      // Nettoyer les timers
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      if (warningTimeoutRef.current) {
        clearTimeout(warningTimeoutRef.current);
      }
      
      isActiveRef.current = false;
    };
  }, [handleActivity, resetTimer]);

  const stopTracking = useCallback(() => {
    isActiveRef.current = false;
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    if (warningTimeoutRef.current) {
      clearTimeout(warningTimeoutRef.current);
    }
  }, []);

  const startTracking = useCallback(() => {
    isActiveRef.current = true;
    resetTimer();
  }, [resetTimer]);

  return {
    stopTracking,
    startTracking,
    resetTimer: handleActivity
  };
};
