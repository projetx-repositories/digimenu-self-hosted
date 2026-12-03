
export interface CloudinaryWidget {
  open: () => void;
  close: () => void;
  destroy: () => void;
}

export interface CloudinaryResult {
  event: string;
  info?: {
    secure_url: string;
    public_id: string;
    bytes: number;
    format: string;
  };
}

export interface CloudinaryWidgetConfig {
  cloudName?: string;
  uploadPreset?: string;
  sources: string[];
  multiple: boolean;
  cropping: boolean;
  showAdvancedOptions: boolean;
  clientAllowedFormats: string[];
  maxFileSize: number;
  resourceType: "image" | "video" | "raw";
  folder: string;
  publicId: string;
}

export type CloudinaryUploadCallback = (error: unknown, result: CloudinaryResult) => void;

export interface CloudinaryGlobal {
  createUploadWidget: (
    config: CloudinaryWidgetConfig,
    callback: CloudinaryUploadCallback
  ) => CloudinaryWidget;
}

export interface UploadWidgetProps {
  onUploadSuccess: (url: string) => void;
  disabled?: boolean;
  maxFileSize?: number;
  currentImageUrl?: string;
}
