
import type { CloudinaryWidget, CloudinaryResult, CloudinaryWidgetConfig } from '@/types/upload';
import { logger } from '@/utils/logger';
import { env } from '@/config/env';

export class CloudinaryService {
  private static instance: CloudinaryService;
  private widget: CloudinaryWidget | null = null;
  private initializationPromise: Promise<boolean> | null = null;

  private constructor() {}

  public static getInstance(): CloudinaryService {
    if (!CloudinaryService.instance) {
      CloudinaryService.instance = new CloudinaryService();
    }
    return CloudinaryService.instance;
  }

  private ensureScriptTag(): void {
    if (env.isTest || typeof document === 'undefined') {
      return;
    }
    const scriptSrc = 'https://upload-widget.cloudinary.com/latest/global/all.js';
    if (document.querySelector(`script[src="${scriptSrc}"]`)) {
      return;
    }
    const script = document.createElement('script');
    script.src = scriptSrc;
    script.async = true;
    document.body.appendChild(script);
  }

  public async waitForCloudinary(): Promise<boolean> {
    if (this.isCloudinaryReady()) {
      return true;
    }

    if (this.initializationPromise) {
      return this.initializationPromise;
    }

    this.ensureScriptTag();

    this.initializationPromise = new Promise((resolve) => {
      let retryTimer: ReturnType<typeof setTimeout> | undefined;
      let settled = false;

      // Timeout après 10 secondes (déclaré avant checkCloudinary pour éviter toute TDZ)
      const timeoutTimer = setTimeout(() => {
        logger.warn('Timeout Cloudinary après 10 secondes');
        finish(false);
      }, 10000);

      function finish(ready: boolean) {
        if (settled) return;
        settled = true;
        if (retryTimer) clearTimeout(retryTimer);
        clearTimeout(timeoutTimer);
        if (!ready) CloudinaryService.instance.initializationPromise = null;
        resolve(ready);
      }

      const checkCloudinary = () => {
        if (this.isCloudinaryReady()) {
          logger.info('Cloudinary SDK prêt', {
            cloudName: env.cloudinary.cloudName,
            uploadPreset: env.cloudinary.uploadPreset
          });
          finish(true);
          return;
        }

        // Vérifier les variables d'environnement
        if (!env.cloudinary.cloudName || !env.cloudinary.uploadPreset) {
          logger.error('Variables d\'environnement Cloudinary manquantes', {
            cloudName: !!env.cloudinary.cloudName,
            uploadPreset: !!env.cloudinary.uploadPreset
          });
          finish(false);
          return;
        }

        retryTimer = setTimeout(checkCloudinary, 500);
      };

      checkCloudinary();
    });

    return this.initializationPromise;
  }

  public isCloudinaryReady(): boolean {
    const ready = !!(window.cloudinary && window.cloudinary.createUploadWidget);
    logger.debug('Vérification Cloudinary', { ready, hasWindow: !!window.cloudinary });
    return ready;
  }

  public async createWidget(
    maxFileSize: number,
    onResult: (error: unknown, result: CloudinaryResult) => void
  ): Promise<CloudinaryWidget | null> {
    try {
      const isReady = await this.waitForCloudinary();
      
      if (!isReady) {
        logger.error('Cloudinary non disponible après initialisation');
        return null;
      }

      const config: CloudinaryWidgetConfig = {
        cloudName: env.cloudinary.cloudName,
        uploadPreset: env.cloudinary.uploadPreset,
        sources: ['local'],
        multiple: false,
        cropping: false,
        showAdvancedOptions: false,
        clientAllowedFormats: ['jpg', 'jpeg', 'png', 'webp'],
        maxFileSize: maxFileSize,
        resourceType: 'image',
        folder: 'menu-items',
        publicId: `menu-item-${Date.now()}`,
      };

      logger.info('Création widget Cloudinary', { config });

      const cloudinary = window.cloudinary;
      if (!cloudinary) {
        logger.error("Cloudinary global object indisponible");
        return null;
      }

      this.widget = cloudinary.createUploadWidget(config, (error: unknown, result: CloudinaryResult) => {
        logger.debug('Callback widget Cloudinary', { error, event: result?.event });
        onResult(error, result);
      });

      if (!this.widget) {
        logger.error('Échec création widget Cloudinary');
        return null;
      }

      logger.info('Widget Cloudinary créé avec succès');
      return this.widget;
    } catch (error) {
      logger.error('Erreur création widget Cloudinary', { error });
      return null;
    }
  }

  public destroyWidget(): void {
    if (this.widget) {
      try {
        this.widget.destroy();
        this.widget = null;
        logger.debug('Widget Cloudinary détruit');
      } catch (error) {
        logger.warn('Erreur destruction widget', { error });
      }
    }
  }
}
