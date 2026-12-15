import { useState } from 'react';
import { toast } from 'sonner';
import { UploadWidgetProps } from '@/types/upload';
import { useCloudinaryUpload } from '@/hooks/useCloudinaryUpload';
import { resolveRuntimeEnv } from '@/config/runtimeConfig';
import { uploadRestaurantMedia } from '@/services/mediaStorageService';
import ImageSelector from './ImageSelector';

interface ExtendedUploadWidgetProps extends UploadWidgetProps {
  currentImageUrl?: string;
  restaurantId?: string | null;
  folder?: 'menu' | 'branding';
}

const SupabaseStorageUploadWidget = ({
  onUploadSuccess,
  disabled = false,
  maxFileSize = 5 * 1024 * 1024,
  currentImageUrl = '',
  restaurantId,
  folder = 'menu',
}: ExtendedUploadWidgetProps) => {
  const [isUploading, setIsUploading] = useState(false);

  const handleFileSelected = async (file: File) => {
    setIsUploading(true);
    try {
      const publicUrl = await uploadRestaurantMedia({
        file,
        restaurantId,
        folder,
        maxFileSize,
      });
      onUploadSuccess(publicUrl);
      toast.success('Image téléversée avec succès');
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Impossible de téléverser l'image.";
      toast.error(message);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <ImageSelector
      imageUrl={currentImageUrl}
      isLoading={isUploading}
      onSelect={() => {}}
      onFileSelected={handleFileSelected}
      onRemove={currentImageUrl ? () => onUploadSuccess('') : undefined}
      disabled={disabled}
    />
  );
};

const CloudinaryUploadWidget = ({
  onUploadSuccess,
  disabled = false,
  maxFileSize = 5 * 1024 * 1024,
  currentImageUrl = '',
}: ExtendedUploadWidgetProps) => {
  const { isLoading, isCloudinaryReady, initError, handleUpload } = useCloudinaryUpload(
    maxFileSize,
    onUploadSuccess
  );

  if (initError) {
    return (
      <div className="border-2 border-dashed border-red-200 rounded-lg p-8 text-center bg-red-50">
        <div className="flex flex-col items-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center">
            <span className="text-red-600 text-xl">⚠️</span>
          </div>
          <div>
            <p className="text-sm font-medium text-red-800 mb-1">Service d'upload indisponible</p>
            <p className="text-xs text-red-600">{initError}</p>
            <p className="text-xs text-red-500 mt-2">
              Vérifiez la configuration Cloudinary ou basculez MEDIA_PROVIDER=supabase
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!isCloudinaryReady) {
    return (
      <div className="border-2 border-dashed border-gray-200 rounded-lg p-8 text-center">
        <div className="flex flex-col items-center space-y-2">
          <div className="w-8 h-8 border-2 border-gray-300 border-t-sapidite-orange rounded-full animate-spin"></div>
          <p className="text-sm text-gray-500">Initialisation du service d'upload...</p>
        </div>
      </div>
    );
  }

  return (
    <ImageSelector
      imageUrl={currentImageUrl}
      isLoading={isLoading}
      onSelect={handleUpload}
      onRemove={currentImageUrl ? () => onUploadSuccess('') : undefined}
      disabled={disabled}
    />
  );
};

const UploadWidget = (props: ExtendedUploadWidgetProps) => {
  const liveMedia = resolveRuntimeEnv().media;

  if (liveMedia.provider === 'cloudinary' && String(resolveRuntimeEnv().appEdition) !== 'saas') {
    return <CloudinaryUploadWidget {...props} />;
  }

  if (liveMedia.provider === 'custom' && !liveMedia.customUploadUrl) {
    return (
      <div className="border-2 border-dashed border-red-200 rounded-lg p-8 text-center bg-red-50">
        <div className="flex flex-col items-center space-y-2">
          <p className="text-sm font-medium text-red-800">Serveur de médias externe non configuré</p>
          <p className="text-xs text-red-600">
            Renseignez CUSTOM_MEDIA_UPLOAD_URL ou basculez MEDIA_PROVIDER=supabase.
          </p>
        </div>
      </div>
    );
  }

  return <SupabaseStorageUploadWidget {...props} />;
};

export default UploadWidget;
