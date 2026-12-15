import React, { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useToast } from "@/components/ui/use-toast";
import { QRCodeCanvas } from "qrcode.react";
import { Loader2, Copy, ExternalLink, Download } from "lucide-react";
import type { Restaurant } from "@/types/restaurant";
import * as restaurantService from "@/services/restaurantService";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { logger } from "@/utils/logger";
import UploadWidget from "../menu/UploadWidget";
import { useAuth } from "@/contexts/AuthContext";
import { buildPublicRestaurantUrl } from "@/config/hostRouting";
import {
  OPENING_HOUR_DAYS,
  OPENING_HOUR_DAY_LABELS,
  normalizeOpeningHours,
  type OpeningHours,
} from "@/features/restaurant-public-info/openingHours";

const optionalEmail = z.union([
  z.literal(""),
  z.string().email("Saisissez une adresse email valide"),
]);

const optionalPublicUrl = z.union([
  z.literal(""),
  z.string().url("Saisissez une URL complète commençant par http:// ou https://"),
]);

const optionalCustomDomain = z.union([
  z.literal(""),
  z
    .string()
    .trim()
    .regex(
      /^(?:https?:\/\/)?[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/,
      "Saisissez un nom de domaine valide (ex: menu.monrestaurant.com)",
    ),
]);

const restaurantSchema = z.object({
  name: z.string().min(2, "Le nom doit contenir au moins 2 caractères"),
  slug: z.string()
    .min(2, "Le slug doit contenir au moins 2 caractères")
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Le slug ne peut contenir que des lettres minuscules, chiffres et tirets"),
  custom_domain: optionalCustomDomain.optional(),
  description: z.string().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  contact_email: optionalEmail,
  opening_hours: z.custom<OpeningHours>(),
  facebook_url: optionalPublicUrl,
  instagram_url: optionalPublicUrl,
  google_maps_url: optionalPublicUrl,
  logo_url: z.string().optional(),
  currency: z.string().min(1, "La devise est requise"),
  is_published: z.boolean(),
});

type RestaurantFormValues = z.infer<typeof restaurantSchema>;

interface RestaurantTabProps {
  restaurant: Restaurant;
}

const RestaurantTab: React.FC<RestaurantTabProps> = ({ restaurant }) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { refreshRestaurant } = useAuth();

  const form = useForm<RestaurantFormValues>({
    resolver: zodResolver(restaurantSchema),
    defaultValues: {
      name: restaurant.name,
      slug: restaurant.slug,
      custom_domain: restaurant.custom_domain || "",
      description: restaurant.description || "",
      phone: restaurant.phone || "",
      address: restaurant.address || "",
      contact_email: restaurant.contact_email || "",
      opening_hours: normalizeOpeningHours(restaurant.opening_hours),
      facebook_url: restaurant.facebook_url || "",
      instagram_url: restaurant.instagram_url || "",
      google_maps_url: restaurant.google_maps_url || "",
      logo_url: restaurant.logo_url || "",
      currency: restaurant.currency || "FCFA",
      is_published: restaurant.is_published,
    },
  });

  useEffect(() => {
    form.reset({
      name: restaurant.name,
      slug: restaurant.slug,
      custom_domain: restaurant.custom_domain || "",
      description: restaurant.description || "",
      phone: restaurant.phone || "",
      address: restaurant.address || "",
      contact_email: restaurant.contact_email || "",
      opening_hours: normalizeOpeningHours(restaurant.opening_hours),
      facebook_url: restaurant.facebook_url || "",
      instagram_url: restaurant.instagram_url || "",
      google_maps_url: restaurant.google_maps_url || "",
      logo_url: restaurant.logo_url || "",
      currency: restaurant.currency || "FCFA",
      is_published: restaurant.is_published,
    });
  }, [restaurant, form]);

  const updateMutation = useMutation({
    mutationFn: (data: RestaurantFormValues) =>
      restaurantService.updateRestaurant(restaurant.id, {
        ...data,
        custom_domain: data.custom_domain ? data.custom_domain.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "") : null,
        contact_email: data.contact_email || null,
        facebook_url: data.facebook_url || null,
        instagram_url: data.instagram_url || null,
        google_maps_url: data.google_maps_url || null,
      }),
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.restaurant });
      await refreshRestaurant();
      toast({
        title: "Informations enregistrées",
        description: "Les informations du restaurant ont été mises à jour",
      });
      logger.info("Restaurant mis à jour avec succès");
    },
    onError: (error: Error) => {
      logger.error("Erreur lors de la mise à jour du restaurant", { error });
      toast({
        title: "Enregistrement impossible",
        description: error.message || "Impossible de mettre à jour le restaurant",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: RestaurantFormValues) => {
    updateMutation.mutate(data);
  };

  const publicUrl = buildPublicRestaurantUrl(restaurant);

  const qrRef = React.useRef<HTMLCanvasElement>(null);

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      toast({ title: "Lien copié" });
    } catch {
      toast({ title: "Sélectionnez le lien pour le copier", variant: "destructive" });
    }
  };

  const downloadQRCode = () => {
    if (!qrRef.current) return;
    const qrUrl = qrRef.current.toDataURL("image/png");
    const link = document.createElement('a');
    link.href = qrUrl;
    link.download = `qr-code-${restaurant.slug}.png`;
    link.click();
  };

  return (
    <div className="max-w-5xl space-y-5">
      <section data-publication-card="true" aria-label="Accès au menu" className="grid min-w-0 overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="min-w-0 space-y-5 p-4 sm:p-6">
          <div>
            <p className="text-sm text-muted-foreground">Menu public</p>
            <h2 className="mt-1 break-words text-xl font-semibold">{restaurant.name}</h2>
          </div>
          <div className="flex items-center justify-between gap-4 border-y border-border py-4">
            <div>
              <label htmlFor="publish-menu" className="text-sm font-medium">Publier le menu</label>
              <p className="mt-1 text-sm text-muted-foreground">{form.watch("is_published") ? "Accessible par lien et QR code" : "Menu privé"}</p>
            </div>
            <Switch id="publish-menu" checked={form.watch("is_published")} disabled={updateMutation.isPending}
              onCheckedChange={(checked) => {
                form.setValue("is_published", checked);
                void form.handleSubmit(onSubmit)();
              }}
            />
          </div>
          <div>
            <label htmlFor="public-menu-link" className="text-sm font-medium">Lien du menu</label>
            <div className="mt-2 flex items-center gap-2">
              <Input id="public-menu-link" value={publicUrl} readOnly onFocus={(event) => event.target.select()} className="min-w-0 flex-1" />
              <Button variant="outline" size="icon" className="h-11 w-11 shrink-0" aria-label="Copier le lien" onClick={copyToClipboard}><Copy /></Button>
              <Button asChild variant="outline" size="icon" className="h-11 w-11 shrink-0">
                <a href={publicUrl} target="_blank" rel="noopener noreferrer" aria-label="Ouvrir le menu dans un nouvel onglet"><ExternalLink /></a>
              </Button>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 border-t border-border bg-muted/30 p-4 lg:flex-col lg:border-l lg:border-t-0">
          <QRCodeCanvas ref={qrRef} value={publicUrl} size={600} marginSize={4} style={{ width: 128, height: 128 }} role="img" aria-label="QR code du menu" />
          <Button variant="outline" onClick={downloadQRCode} className="min-h-11"><Download />Télécharger le QR code</Button>
        </div>
      </section>

      <Card data-restaurant-details="true" className="rounded-xl border-border bg-card shadow-none">
        <CardHeader className="border-b border-border px-4 py-5 sm:px-6">
          <CardTitle className="text-lg">Informations du restaurant</CardTitle>
          <CardDescription>
            Ces informations apparaissent sur les pages client.
          </CardDescription>
        </CardHeader>
        <CardContent className="px-4 py-5 sm:px-6">
          <Form {...form}>
            <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
              <section aria-labelledby="restaurant-identity-title" className="space-y-5">
                <div>
                  <h3 id="restaurant-identity-title" className="text-base font-semibold text-foreground">Identité</h3>
                  <p className="mt-1 text-sm text-muted-foreground">Nom, adresse et présentation de l’établissement.</p>
                </div>
                <div className="grid gap-5 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nom du restaurant</FormLabel>
                      <FormControl>
                        <Input placeholder="Nom du restaurant" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="slug"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Identifiant URL (slug)</FormLabel>
                      <FormControl>
                        <Input placeholder="mon-restaurant" {...field} />
                      </FormControl>
                      <FormDescription className="text-xs">
                        Adresse publique /r/{field.value || 'mon-restaurant'}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Téléphone de contact</FormLabel>
                      <FormControl>
                        <Input placeholder="+242 06 123 4567" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="currency"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Devise</FormLabel>
                      <FormControl>
                        <Input placeholder="FCFA" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              <FormField
                control={form.control}
                name="address"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Adresse physique</FormLabel>
                    <FormControl>
                      <Input placeholder="123 Avenue de la Paix, Brazzaville" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="contact_email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-2">
                      Email public
                    </FormLabel>
                    <FormControl>
                      <Input type="email" placeholder="contact@restaurant.com" {...field} />
                    </FormControl>
                    <FormDescription>Affiché sur la page Contact et dans le pied de page.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Présentation</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Restaurant gastronomique de spécialités congolaises et grillades au feu de bois..."
                        className="resize-none h-24"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
                </div>
              </section>

              <section aria-labelledby="opening-hours-title" className="space-y-4 border-t border-border pt-6">
                <div>
                  <h3 id="opening-hours-title" className="text-base font-semibold text-foreground">Horaires d’ouverture</h3>
                  <p className="mt-1 text-sm text-muted-foreground">Les horaires affichés aux clients, jour par jour.</p>
                </div>
                <div className="divide-y divide-border">
                  {OPENING_HOUR_DAYS.map((day) => {
                    const slot = form.watch("opening_hours")[day];
                    const dayLabel = OPENING_HOUR_DAY_LABELS[day];
                    return (
                      <div key={day} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 py-3 sm:grid-cols-[7rem_6rem_minmax(0,22rem)]">
                        <span className="text-sm font-medium text-slate-800">{dayLabel}</span>
                        <div className="flex items-center gap-2">
                          <Switch
                            aria-label={`Ouvert le ${dayLabel.toLocaleLowerCase("fr")}`}
                            checked={slot.is_open}
                            onCheckedChange={(checked) => form.setValue(`opening_hours.${day}.is_open`, checked, { shouldDirty: true })}
                          />
                          <span className="text-xs text-slate-500">{slot.is_open ? "Ouvert" : "Fermé"}</span>
                        </div>
                        <div className="col-span-2 grid min-w-0 grid-cols-2 gap-2 sm:col-span-1 [&_input]:min-w-0">
                          <Input
                            type="time"
                            aria-label={`Ouverture ${dayLabel.toLocaleLowerCase("fr")}`}
                            value={slot.open}
                            disabled={!slot.is_open}
                            onChange={(event) => form.setValue(`opening_hours.${day}.open`, event.target.value, { shouldDirty: true })}
                          />
                          <Input
                            type="time"
                            aria-label={`Fermeture ${dayLabel.toLocaleLowerCase("fr")}`}
                            value={slot.close}
                            disabled={!slot.is_open}
                            onChange={(event) => form.setValue(`opening_hours.${day}.close`, event.target.value, { shouldDirty: true })}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section aria-labelledby="online-presence-title" className="space-y-4 border-t border-border pt-6">
                <div>
                  <h3 id="online-presence-title" className="text-base font-semibold text-foreground">Liens et logo</h3>
                  <p className="mt-1 text-sm text-muted-foreground">Renseignez les liens à afficher sur votre page.</p>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="custom_domain"
                    render={({ field }) => (
                      <FormItem className="md:col-span-2">
                        <FormLabel>Domaine personnalisé (optionnel)</FormLabel>
                        <FormControl>
                          <Input placeholder="menu.votre-restaurant.com" {...field} value={field.value || ""} />
                        </FormControl>
                        <FormDescription>
                          Pointez un enregistrement DNS A/CNAME vers ce serveur : le certificat HTTPS sera généré automatiquement.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  {([
                    ["facebook_url", "Facebook", "https://facebook.com/votre-restaurant"],
                    ["instagram_url", "Instagram", "https://instagram.com/votre-restaurant"],
                    ["google_maps_url", "Google Maps", "https://maps.google.com/…"],
                  ] as const).map(([name, label, placeholder]) => (
                    <FormField
                      key={name}
                      control={form.control}
                      name={name}
                      render={({ field }) => (
                        <FormItem className={name === "google_maps_url" ? "md:col-span-2" : ""}>
                          <FormLabel>{label}</FormLabel>
                          <FormControl>
                            <Input type="url" placeholder={placeholder} {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  ))}
                </div>
              <FormField
                control={form.control}
                name="logo_url"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Logo du restaurant</FormLabel>
                    <div className="space-y-3">
                      <UploadWidget
                        onUploadSuccess={(url) => field.onChange(url)}
                        currentImageUrl={field.value}
                      />
                      <Input
                        placeholder="Ou collez l'URL directe de votre logo..."
                        value={field.value || ""}
                        onChange={field.onChange}
                      />
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
              </section>

              <div className="flex flex-col items-stretch gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-end">
              {form.formState.isDirty && <p role="status" className="text-sm text-muted-foreground sm:mr-auto">Modifications non enregistrées</p>}
              <Button
                type="submit"
                disabled={updateMutation.isPending || !form.formState.isDirty}
                className="min-h-11 w-full sm:w-auto"
              >
                {updateMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Enregistrement...
                  </>
                ) : (
                  "Enregistrer les modifications"
                )}
              </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
};

export default RestaurantTab;

