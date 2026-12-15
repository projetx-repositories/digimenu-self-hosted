import { supabase } from "@/integrations/supabase/client";
import { CLIENT_THEME_IDS, type ClientThemeId } from "@/features/client-theme/catalog";

export interface ManagedClientTheme {
  themeId: ClientThemeId;
  label: string;
  description: string;
  previewImageUrl: string | null;
  previewAlt: string | null;
  displayOrder: number;
}

function isSupportedClientTheme(value: string): value is ClientThemeId {
  return CLIENT_THEME_IDS.includes(value as ClientThemeId);
}

export function toPreviewUrl(storagePath: string | null): string | null {
  if (!storagePath) return null;

  return supabase.storage.from("theme-previews").getPublicUrl(storagePath).data.publicUrl;
}

export async function getPublishedClientThemeCatalog(): Promise<ManagedClientTheme[]> {
  const { data, error } = await supabase
    .from("client_theme_catalog")
    .select("theme_id, label, description, preview_storage_path, preview_alt, display_order")
    .eq("status", "published")
    .order("display_order", { ascending: true });

  if (error) throw error;

  return [...(data ?? [])]
    .sort((left, right) => left.display_order - right.display_order)
    .filter((theme): theme is typeof theme & { theme_id: ClientThemeId } => isSupportedClientTheme(theme.theme_id))
    .map((theme) => ({
      themeId: theme.theme_id,
      label: theme.label,
      description: theme.description,
      previewImageUrl: toPreviewUrl(theme.preview_storage_path),
      previewAlt: theme.preview_alt,
      displayOrder: theme.display_order,
    }));
}
