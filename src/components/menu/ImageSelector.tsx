import React, { useRef, useState } from 'react';
import { Upload, X, Image as ImageIcon } from 'lucide-react';
import { Button } from '../ui/button';

interface ImageSelectorProps {
  imageUrl?: string;
  isLoading: boolean;
  onSelect: () => void;
  onFileSelected?: (file: File) => void;
  onRemove?: () => void;
  disabled?: boolean;
}

const ImageSelector: React.FC<ImageSelectorProps> = ({
  imageUrl,
  isLoading,
  onSelect,
  onFileSelected,
  onRemove,
  disabled = false
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const triggerPicker = () => {
    if (disabled || isLoading) return;
    if (onFileSelected && fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
      return;
    }
    onSelect();
  };

  const handleSelectClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    triggerPicker();
  };

  const handleRemoveClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    onRemove?.();
  };

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (selectedFile && onFileSelected) {
      onFileSelected(selectedFile);
    }
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    if (!onFileSelected || disabled || isLoading) return;
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    if (!onFileSelected) return;
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    if (!onFileSelected || disabled || isLoading) return;
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    const droppedFile = event.dataTransfer.files?.[0];
    if (droppedFile) {
      onFileSelected(droppedFile);
    }
  };

  const hiddenInput = onFileSelected ? (
    <input
      ref={fileInputRef}
      type="file"
      accept="image/jpeg,image/png,image/webp,image/avif"
      className="sr-only"
      onChange={handleInputChange}
      disabled={disabled || isLoading}
      aria-label="Sélectionner un fichier image"
    />
  ) : null;

  if (imageUrl && !isLoading) {
    return (
      <div className="relative">
        {hiddenInput}
        <div className="relative rounded-lg overflow-hidden border-2 border-gray-200">
          <img
            src={imageUrl}
            alt="Image sélectionnée"
            className="w-full h-48 object-cover"
          />
          <div className="absolute inset-0 bg-black bg-opacity-0 hover:bg-opacity-30 transition-all duration-200 flex items-center justify-center">
            <div className="opacity-0 hover:opacity-100 transition-opacity duration-200 flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={handleSelectClick}
                disabled={disabled}
              >
                <Upload className="w-4 h-4 mr-1" />
                Changer
              </Button>
              {onRemove && (
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={handleRemoveClick}
                  disabled={disabled}
                >
                  <X className="w-4 h-4 mr-1" />
                  Supprimer
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`
        relative border-2 border-dashed rounded-lg p-8 text-center
        ${!disabled && !isLoading ? (isDragging ? 'border-sapidite-orange bg-amber-50/40' : 'border-gray-300 hover:border-sapidite-orange cursor-pointer') : 'border-gray-200'}
        ${isLoading ? 'opacity-50' : ''}
        ${disabled ? 'cursor-not-allowed bg-gray-50' : ''}
        transition-colors duration-200
      `}
      onClick={!disabled && !isLoading ? triggerPicker : undefined}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {hiddenInput}
      <div className="flex flex-col items-center justify-center space-y-4">
        {isLoading ? (
          <>
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-sapidite-orange"></div>
            <div className="text-center">
              <p className="text-sm font-medium text-gray-700">Upload en cours...</p>
              <p className="text-xs text-gray-500">Veuillez patienter</p>
            </div>
          </>
        ) : (
          <>
            <ImageIcon className={`w-12 h-12 ${disabled ? 'text-gray-300' : 'text-gray-400'}`} />
            <div className="text-center">
              <p className={`text-sm font-medium mb-1 ${disabled ? 'text-gray-400' : 'text-gray-900'}`}>
                {disabled ? 'Sélection d\'image désactivée' : 'Cliquez pour sélectionner une image'}
              </p>
              <p className={`text-xs ${disabled ? 'text-gray-400' : 'text-gray-500'}`}>
                JPG, PNG, WEBP, AVIF - Max 5 Mo
              </p>
              {!disabled && (
                <p className="text-xs text-sapidite-orange mt-2">
                  Glissez-déposez ou cliquez pour choisir
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default ImageSelector;
