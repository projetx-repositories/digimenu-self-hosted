import React from 'react';
import ClientPageLoading from './layout/ClientPageLoading';

interface LoadingFallbackProps {
  error?: Error;
  retry?: () => void;
  message?: string;
}

const LoadingFallback: React.FC<LoadingFallbackProps> = ({ 
  error, 
  retry, 
  message = "Chargement en cours..." 
}) => {
  if (error) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center">
        <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
          <span className="text-2xl">⚠️</span>
        </div>
        <h3 className="text-lg font-medium text-gray-900 mb-2">
          Erreur de chargement
        </h3>
        <p className="text-gray-600 mb-4">
          Impossible de charger cette section.
        </p>
        {retry && (
          <button
            onClick={retry}
            className="bg-sapidite-or hover:bg-sapidite-marron text-white px-4 py-2 rounded-lg font-medium transition-colors"
          >
            Réessayer
          </button>
        )}
      </div>
    );
  }

  return (
    <ClientPageLoading message={message} variant="default" />
  );
};

export default LoadingFallback;
