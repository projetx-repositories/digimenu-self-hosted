
import { useState, useEffect, useCallback } from 'react';
import { usePersistenceEngine } from './usePersistenceEngine';
import { logger } from '@/utils/logger';

export interface FormDraft {
  formId: string;
  data: Record<string, unknown>;
  timestamp: number;
}

export function useFormPersistence(formId: string, autoSaveInterval = 2000) {
  const [isDirty, setIsDirty] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);

  const {
    data: draft,
    saveData: saveDraft,
    clearData: clearDraft
  } = usePersistenceEngine<FormDraft | null>({
    key: `form.draft.${formId}`,
    storageType: 'localStorage',
    defaultValue: null,
    ttl: 24 * 60 * 60 * 1000, // 24 heures
  });

  // Sauvegarder les données du formulaire
  const saveFormData = useCallback((formData?: Record<string, unknown>) => {
    if (!formData && !draft) return;

    const dataToSave = formData || draft?.data || {};
    const draftToSave: FormDraft = {
      formId,
      data: dataToSave,
      timestamp: Date.now(),
    };

    saveDraft(draftToSave);
    setLastSaved(new Date());
    setIsDirty(false);
    logger.debug("Brouillon sauvegardé", { formId });
  }, [formId, draft, saveDraft]);

  // Auto-sauvegarde
  useEffect(() => {
    if (!isDirty) return;

    const timer = setTimeout(() => {
      if (isDirty) {
        saveFormData();
      }
    }, autoSaveInterval);

    return () => clearTimeout(timer);
  }, [isDirty, autoSaveInterval, saveFormData]);

  // Marquer le formulaire comme modifié
  const markDirty = useCallback(() => {
    setIsDirty(true);
  }, []);

  // Récupérer le brouillon sauvegardé
  const getDraft = useCallback((): Record<string, unknown> | null => {
    if (draft && draft.formId === formId) {
      return draft.data;
    }
    return null;
  }, [draft, formId]);

  // Supprimer le brouillon
  const removeDraft = useCallback(() => {
    clearDraft();
    setIsDirty(false);
    setLastSaved(null);
    logger.debug("Brouillon supprimé", { formId });
  }, [formId, clearDraft]);

  // Vérifier s'il y a un brouillon disponible
  const hasDraft = useCallback(() => {
    return draft && draft.formId === formId && Object.keys(draft.data).length > 0;
  }, [draft, formId]);

  return {
    saveFormData,
    markDirty,
    getDraft,
    removeDraft,
    hasDraft: hasDraft(),
    isDirty,
    lastSaved,
  };
}
