import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Moon, Palette, Save, Sun } from "lucide-react";
import { Form } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import type { Restaurant } from "@/types/restaurant";
import type { ThemeCustomizationFormValues, ThemeFormValues } from "@/types/theme";
import { DEFAULT_THEME } from "@/types/theme";
import { queryKeys } from "@/lib/queryKeys";
import { logger } from "@/utils/logger";
import { toast } from "sonner";
import * as restaurantService from "@/services/restaurantService";
import ClientThemeSelector from "@/components/admin/ClientThemeSelector";
import { CLIENT_THEME_IDS, clientThemeCatalog, resolveClientTheme, type ClientThemeId } from "@/features/client-theme/catalog";
import { parseClientThemeSettings, type ClientThemeSettings } from "@/features/client-theme/settings";

const themeSchema = z.object({
  theme_primary_color: z.string().regex(/^#[0-9a-f]{6}$/i),
  theme_secondary_color: z.string().regex(/^#[0-9a-f]{6}$/i),
  theme_background_color: z.string().min(1),
  theme_text_color: z.string().min(1),
  theme_font_heading: z.string().min(1),
  theme_font_body: z.string().min(1),
  theme_card_radius: z.enum(["none", "sm", "md", "lg", "xl", "full"]),
  theme_button_style: z.enum(["rounded", "square", "pill"]),
  client_theme_id: z.enum(CLIENT_THEME_IDS),
  client_theme_settings: z.custom<ClientThemeSettings>().optional(),
});

interface ThemeCustomizationTabProps { restaurant: Restaurant; }

const ThemeCustomizationTab = ({ restaurant }: ThemeCustomizationTabProps) => {
  const queryClient = useQueryClient();
  const initialValues = useMemo<ThemeCustomizationFormValues>(() => ({
    theme_primary_color: restaurant.theme_primary_color || DEFAULT_THEME.theme_primary_color,
    theme_secondary_color: restaurant.theme_secondary_color || DEFAULT_THEME.theme_secondary_color,
    theme_background_color: restaurant.theme_background_color || DEFAULT_THEME.theme_background_color,
    theme_text_color: restaurant.theme_text_color || DEFAULT_THEME.theme_text_color,
    theme_font_heading: restaurant.theme_font_heading || DEFAULT_THEME.theme_font_heading,
    theme_font_body: restaurant.theme_font_body || DEFAULT_THEME.theme_font_body,
    theme_card_radius: (restaurant.theme_card_radius as ThemeFormValues["theme_card_radius"]) || DEFAULT_THEME.theme_card_radius,
    theme_button_style: (restaurant.theme_button_style as ThemeFormValues["theme_button_style"]) || DEFAULT_THEME.theme_button_style,
    client_theme_id: resolveClientTheme(restaurant.client_theme_id),
    client_theme_settings: parseClientThemeSettings(restaurant.client_theme_settings),
  }), [restaurant]);
  const form = useForm<ThemeCustomizationFormValues>({ resolver: zodResolver(themeSchema), defaultValues: initialValues });
  const values = form.watch();
  const darkMode = values.client_theme_settings?.appearance?.mode === "dark";

  const updateMutation = useMutation({
    mutationFn: (data: ThemeCustomizationFormValues) => restaurantService.updateRestaurant(restaurant.id, data),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.restaurant });
      queryClient.invalidateQueries({ queryKey: ["tenant-restaurant"] });
      form.reset(form.getValues());
      toast.success("Personnalisation enregistrée");
      logger.info("Thème mis à jour", { updatedId: updated.id });
    },
    onError: (error: Error) => {
      logger.error("Erreur thème", { error });
      toast.error(error.message || "Impossible d’enregistrer le thème");
    },
  });

  const updateColor = (field: "theme_primary_color" | "theme_secondary_color", value: string) => {
    form.setValue(field, value, { shouldDirty: true, shouldTouch: true });
  };
  const setTheme = (themeId: ClientThemeId) => {
    const next = {
      ...clientThemeCatalog[themeId].tokens,
      client_theme_id: themeId,
      client_theme_settings: values.client_theme_settings,
    };
    form.reset(next, { keepDefaultValues: true });
  };
  const toggleDarkMode = () => {
    const current = parseClientThemeSettings(form.getValues("client_theme_settings"));
    form.setValue(
      "client_theme_settings",
      { ...current, appearance: { mode: darkMode ? "light" : "dark" } },
      { shouldDirty: true },
    );
  };

  return (
    <Form {...form}>
      <form
        data-theme-customization-shell="true"
        onSubmit={form.handleSubmit(
          (data) => updateMutation.mutate(data),
          () => toast.error("Les deux couleurs doivent être au format hexadécimal."),
        )}
        className="space-y-8"
      >
        <section className="overflow-hidden rounded-2xl border border-[#E8E6E0] bg-[#FCFCFA]">
          <div className="border-b border-[#E8E6E0] px-5 py-5 sm:px-6">
            <p className="text-sm font-medium text-[#722F37]">Aperçu et identité visuelle</p>
            <p className="mt-1 max-w-2xl text-sm leading-5 text-slate-600">
              Choisissez la structure de vos pages client, puis ajustez les éléments qui portent votre marque.
            </p>
          </div>
          <div className="p-5 sm:p-6">
            <ClientThemeSelector
              selectedThemeId={values.client_theme_id}
              onApply={(themeId) => setTheme(themeId)}
              previewUrl={restaurant.slug ? `/r/${restaurant.slug}/commander` : undefined}
              disabled={updateMutation.isPending}
              presentation="compact"
            />
          </div>
        </section>

        <div data-theme-controls="true">
          <section aria-labelledby="palette-title" className="rounded-2xl border border-[#E8E6E0] bg-[#FCFCFA] p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E7D9DA] bg-[#F6EFEF] text-[#722F37]">
                <Palette className="h-[18px] w-[18px]" strokeWidth={1.75} />
              </div>
              <div>
                <h2 id="palette-title" className="text-lg font-medium text-slate-950">Couleurs de marque</h2>
                <p className="mt-1 text-sm leading-5 text-slate-600">Ces deux couleurs structurent les actions et repères importants des pages client.</p>
              </div>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {(["theme_primary_color", "theme_secondary_color"] as const).map((field) => {
                const label = field === "theme_primary_color" ? "Couleur principale" : "Couleur secondaire";
                return (
                  <label key={field} className="space-y-2 text-sm font-medium text-slate-700">
                    <span>{label}</span>
                    <span className="flex h-12 items-center gap-3 rounded-lg border border-[#E8E6E0] bg-white px-2">
                      <input aria-label={label} type="color" value={values[field]} onChange={(event) => updateColor(field, event.target.value)} className="h-8 w-9 cursor-pointer rounded-md border-0 bg-transparent p-0" />
                      <input aria-label={`${label} hexadécimal`} value={values[field]} onChange={(event) => updateColor(field, event.target.value)} className="min-w-0 flex-1 border-0 bg-transparent font-mono text-sm uppercase outline-none" />
                    </span>
                  </label>
                );
              })}
            </div>
            <div className="mt-6 flex items-center justify-between gap-4 border-t border-[#E8E6E0] pt-5">
              <div>
                <h3 className="font-medium text-slate-950">Mode sombre</h3>
                <p className="mt-0.5 text-sm text-slate-500">Adapte les surfaces de Commande, Suivi et Contact ; vos deux couleurs sont conservées.</p>
              </div>
              <Button type="button" aria-label="Mode sombre" aria-pressed={darkMode} onClick={toggleDarkMode} variant={darkMode ? "default" : "outline"} size="icon" className={darkMode ? "shrink-0" : "shrink-0 border-[#D8D4CC] bg-white text-slate-700 hover:bg-[#F7F7F5]"}>
                {darkMode ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              </Button>
            </div>
          </section>
        </div>

        <div className="flex justify-end border-t border-[#E8E6E0] pt-5">
          <Button type="submit" disabled={updateMutation.isPending}>
            {updateMutation.isPending ? "Enregistrement…" : <><Save className="mr-2 h-4 w-4" />Enregistrer les modifications</>}
          </Button>
        </div>
      </form>
    </Form>
  );
};

export default ThemeCustomizationTab;
