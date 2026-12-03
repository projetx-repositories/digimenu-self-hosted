
import { useEffect, useRef, useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import { CloudinaryService } from '@/services/cloudinaryService';
import { CloudinaryWidget, CloudinaryResult } from '@/types/upload';
import { logger } from '@/utils/logger';

export const useCloudinaryUpload = (
  maxFileSize: number,
  onUploadSuccess: (url: string) => void
) => {
  const cloudinaryService = useRef(CloudinaryService.getInstance());
  const widgetRef = useRef<CloudinaryWidget | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isCloudinaryReady, setIsCloudinaryReady] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  
  const { toast } = useToast();

  // Initialiser Cloudinary
  useEffect(() => {
    const service = cloudinaryService.current;

    const initializeCloudinary = async () => {
      try {
        logger.info('Initialisation Cloudinary...');
        const ready = await service.waitForCloudinary();
        
        if (ready) {
          setIsCloudinaryReady(true);
          setInitError(null);
          logger.info('Cloudinary initialisé avec succès');
        } else {
          setIsCloudinaryReady(false);
          setInitError('Service d\'upload non disponible');
          logger.error('Échec initialisation Cloudinary');
        }
      } catch (error) {
        setIsCloudinaryReady(false);
        setInitError('Erreur d\'initialisation du service d\'upload');
        logger.error('Erreur initialisation Cloudinary', { error });
      }
    };

    initializeCloudinary();

    return () => {
      service.destroyWidget();
    };
  }, []);

  // Créer le widget une fois Cloudinary prêt
  useEffect(() => {
    if (!isCloudinaryReady || widgetRef.current) return;

    const createWidget = async () => {
      const handleResult = (error: unknown, result: CloudinaryResult) => {
        logger.debug('Résultat upload Cloudinary', { 
          error: !!error, 
          event: result?.event,
          hasUrl: !!result?.info?.secure_url 
        });

        if (error) {
          logger.error('Erreur upload Cloudinary', { error });
          toast({
            variant: "destructive",
            title: "Erreur d'upload",
            description: "Impossible de téléverser l'image. Veuillez réessayer."
          });
          setIsLoading(false);
          return;
        }

        if (result.event === "success" && result.info?.secure_url) {
          logger.info('Upload réussi', { url: result.info.secure_url });
          onUploadSuccess(result.info.secure_url);
          toast({
            title: "Upload réussi",
            description: "L'image a été téléversée avec succès."
          });
          setIsLoading(false);
        } else if (result.event === "queues-start") {
          logger.info('Début upload');
          setIsLoading(true);
        } else if (result.event === "queues-end") {
          logger.info('Fin upload');
          setIsLoading(false);
        }
      };

      try {
        const widget = await cloudinaryService.current.createWidget(maxFileSize, handleResult);
        if (widget) {
          widgetRef.current = widget;
          logger.info('Widget prêt pour utilisation');
        } else {
          throw new Error('Impossible de créer le widget');
        }
      } catch (error) {
        logger.error('Erreur création widget', { error });
        setInitError('Impossible d\'initialiser le sélecteur d\'images');
      }
    };

    createWidget();
  }, [isCloudinaryReady, maxFileSize, onUploadSuccess, toast]);

  const handleUpload = () => {
    if (!widgetRef.current) {
      logger.warn('Tentative d\'upload sans widget');
      toast({
        variant: "destructive",
        title: "Erreur",
        description: initError || "Service d'upload non disponible."
      });
      return;
    }

    try {
      logger.info('Ouverture widget upload');
      widgetRef.current.open();
    } catch (error) {
      logger.error('Erreur ouverture widget', { error });
      toast({
        variant: "destructive",
        title: "Erreur",
        description: "Impossible d'ouvrir le sélecteur de fichier."
      });
    }
  };

  return {
    isLoading,
    isCloudinaryReady,
    initError,
    handleUpload
  };
};
