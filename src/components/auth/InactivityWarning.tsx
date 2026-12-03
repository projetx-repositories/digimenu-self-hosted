
import React, { useState, useEffect } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface InactivityWarningProps {
  isOpen: boolean;
  onContinue: () => void;
  onLogout: () => void;
  countdown?: number; // secondes avant déconnexion automatique
}

export const InactivityWarning: React.FC<InactivityWarningProps> = ({
  isOpen,
  onContinue,
  onLogout,
  countdown = 60
}) => {
  const [timeLeft, setTimeLeft] = useState(countdown);

  useEffect(() => {
    if (!isOpen) {
      setTimeLeft(countdown);
      return;
    }

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          onLogout();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isOpen, countdown, onLogout]);

  const handleOpenChange = (open: boolean) => {
    // Empêcher la fermeture automatique - on gère l'état manuellement via les boutons
    if (!open) {
      return;
    }
  };

  return (
    <AlertDialog open={isOpen} onOpenChange={handleOpenChange}>
      <AlertDialogContent onEscapeKeyDown={(e) => e.preventDefault()}>
        <AlertDialogHeader>
          <AlertDialogTitle>Session bientôt expirée</AlertDialogTitle>
          <AlertDialogDescription>
            Votre session d'administration sera automatiquement fermée dans {timeLeft} secondes 
            en raison d'inactivité. Souhaitez-vous continuer à travailler ?
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onLogout}>
            Se déconnecter
          </AlertDialogCancel>
          <AlertDialogAction onClick={onContinue}>
            Continuer à travailler
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
