
import { logger } from './logger';
import { env } from '@/config/env';

export const validateCloudinaryConfig = (): boolean => {
  const cloudName = env.cloudinary.cloudName;
  const uploadPreset = env.cloudinary.uploadPreset;

  if (!cloudName) {
    logger.error('Variable VITE_CLOUDINARY_CLOUD_NAME manquante');
    return false;
  }

  if (!uploadPreset) {
    logger.error('Variable VITE_CLOUDINARY_UPLOAD_PRESET manquante');
    return false;
  }

  logger.info('Configuration Cloudinary valide', {
    cloudName: cloudName.substring(0, 5) + '...',
    uploadPreset: uploadPreset.substring(0, 5) + '...'
  });

  return true;
};

export const getCloudinaryConfig = () => ({
  cloudName: env.cloudinary.cloudName,
  uploadPreset: env.cloudinary.uploadPreset,
  isValid: validateCloudinaryConfig()
});
