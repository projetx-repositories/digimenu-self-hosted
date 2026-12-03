
import { useEffect, useState } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertTriangle, CheckCircle, XCircle } from 'lucide-react';
import { debugSupabaseConfig, testSupabaseConnection } from '@/utils/supabaseDebug';
import { supabase } from '@/integrations/supabase/client';

type ConnectionStatus = 'checking' | 'connected' | 'error' | 'misconfigured';

export function SupabaseStatusIndicator() {
  const [status, setStatus] = useState<ConnectionStatus>('checking');
  const [errorMessage, setErrorMessage] = useState<string>('');

  useEffect(() => {
    const checkConnection = async () => {
      // Vérifier d'abord la configuration
      const configValid = debugSupabaseConfig();
      
      if (!configValid) {
        setStatus('misconfigured');
        setErrorMessage('Variables d\'environnement Supabase manquantes');
        return;
      }

      // Tester la connexion
      try {
        const connectionOk = await testSupabaseConnection(supabase);
        if (connectionOk) {
          setStatus('connected');
        } else {
          setStatus('error');
          setErrorMessage('Impossible de se connecter à Supabase');
        }
      } catch (error) {
        setStatus('error');
        setErrorMessage(error instanceof Error ? error.message : 'Erreur de connexion');
      }
    };

    checkConnection();
  }, []);

  if (status === 'connected') {
    return null; // N'afficher que les problèmes
  }

  const getIcon = () => {
    switch (status) {
      case 'checking':
        return <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />;
      case 'misconfigured':
        return <AlertTriangle className="h-4 w-4" />;
      case 'error':
        return <XCircle className="h-4 w-4" />;
      default:
        return <CheckCircle className="h-4 w-4" />;
    }
  };

  const getVariant = () => {
    switch (status) {
      case 'checking':
        return 'default';
      case 'misconfigured':
        return 'destructive';
      case 'error':
        return 'destructive';
      default:
        return 'default';
    }
  };

  const getMessage = () => {
    switch (status) {
      case 'checking':
        return 'Vérification de la connexion Supabase...';
      case 'misconfigured':
        return `Configuration Supabase incomplète: ${errorMessage}`;
      case 'error':
        return `Erreur Supabase: ${errorMessage}`;
      default:
        return 'Supabase connecté';
    }
  };

 const shouldShowAlert = status === 'misconfigured' || status === 'error';

return ( shouldShowAlert && (
    <Alert variant={getVariant()} className="mb-4">
      {getIcon()}
      <AlertDescription>
        {getMessage()}
        {status === 'misconfigured' && (
          <div className="mt-2 text-sm">
            Créez un fichier .env.development avec vos variables Supabase ou vérifiez votre configuration.
          </div>
        )}
      </AlertDescription>
    </Alert>
  ));
}
