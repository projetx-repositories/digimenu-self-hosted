import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronDown, ChevronUp, Eye, Loader2, Save, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import PublicPageRenderer from "@/features/restaurant-page/PublicPageRenderer";
import { getAllTemplates, getTemplate, createDefaultPageConfig } from "@/features/restaurant-page/templateRegistry";
import type { PageBlock, PageConfig, TemplateId } from "@/features/restaurant-page/types";
import {
  getRestaurantPageDraft,
  publishRestaurantPageConfig,
  saveRestaurantPageDraft,
} from "@/services/restaurantPageService";
import type { Restaurant } from "@/types/restaurant";
import { moveBlockToZone, reorderBlockInZone } from "./placement";

interface RestaurantPageConfiguratorProps {
  restaurant: Restaurant;
}

const blockLabels: Record<PageBlock["kind"], string> = {
  hero: "En-tête",
  promotion: "Carte promotionnelle",
  "restaurant-info": "Informations du restaurant",
  actions: "Boutons d'action",
  categories: "Catégories",
  "featured-dishes": "Plats signature",
  menu: "Carte complète",
  hours: "Horaires",
  "social-links": "Réseaux sociaux",
};

const orderedBlocks = (config: PageConfig) => [...config.blocks].sort((left, right) => left.order - right.order);

export default function RestaurantPageConfigurator({ restaurant }: RestaurantPageConfiguratorProps) {
  const queryClient = useQueryClient();
  const [config, setConfig] = useState<PageConfig | null>(null);
  const [revision, setRevision] = useState(0);

  const draftQuery = useQuery({
    queryKey: ["restaurant-page-draft", restaurant.id],
    queryFn: () => getRestaurantPageDraft(restaurant),
  });

  useEffect(() => {
    if (draftQuery.data) {
      setConfig(draftQuery.data.config);
      setRevision(draftQuery.data.revision);
    }
  }, [draftQuery.data]);

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!config) throw new Error("Configuration indisponible");
      return saveRestaurantPageDraft({ restaurantId: restaurant.id, config, expectedRevision: revision });
    },
    onSuccess: (draft) => {
      setConfig(draft.config);
      setRevision(draft.revision);
      queryClient.setQueryData(["restaurant-page-draft", restaurant.id], draft);
      toast.success("Brouillon enregistré");
    },
    onError: () => {
      toast.error("Le brouillon n'a pas pu être enregistré. Rechargez la page si un autre administrateur l'a modifié.");
    },
  });

  const publishMutation = useMutation({
    mutationFn: () => publishRestaurantPageConfig({ restaurantId: restaurant.id, expectedRevision: revision }),
    onSuccess: (publication) => {
      queryClient.setQueryData(["public-restaurant-page", restaurant.id], publication);
      toast.success("Votre vitrine client est publiée");
    },
    onError: () => {
      toast.error("La publication a échoué. Enregistrez d'abord le brouillon actuel.");
    },
  });

  if (draftQuery.isError) {
    return (
      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle>Configuration de vitrine indisponible</CardTitle>
          <CardDescription>
            La migration de personnalisation doit être appliquée avant de pouvoir enregistrer ou publier une vitrine.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  if (draftQuery.isLoading || !config) {
    return (
      <Card>
        <CardContent className="flex min-h-48 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-amber-600" aria-label="Chargement de la vitrine" />
        </CardContent>
      </Card>
    );
  }

  const template = getTemplate(config.templateId);
  const updateBlock = (blockId: string, patch: Partial<PageBlock>) => {
    setConfig((current) => current && ({
      ...current,
      blocks: current.blocks.map((block) => block.id === blockId ? { ...block, ...patch } : block),
    }));
  };

  const updateBlockText = (blockId: string, field: "title" | "description", value: string) => {
    setConfig((current) => current && ({
      ...current,
      blocks: current.blocks.map((block) => block.id === blockId
        ? { ...block, settings: { ...block.settings, [field]: value } }
        : block),
    }));
  };

  return (
    <section className="space-y-6" aria-label="Constructeur de vitrine client">
      <Card className="border-amber-200 bg-amber-50/40">
        <CardHeader className="gap-1">
          <CardTitle className="flex items-center gap-2 text-xl"><Eye className="h-5 w-5" /> Vitrine client</CardTitle>
          <CardDescription>
            Choisissez une composition puis activez, déplacez et ordonnez uniquement les blocs prévus pour ce modèle.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="max-w-md space-y-2">
            <Label htmlFor="template">Modèle de page</Label>
            <Select
              value={config.templateId}
              onValueChange={(value: TemplateId) => setConfig(createDefaultPageConfig(value, restaurant))}
            >
              <SelectTrigger id="template"><SelectValue /></SelectTrigger>
              <SelectContent>
                {getAllTemplates().map((item) => (
                  <SelectItem key={item.id} value={item.id}>{item.label} — {item.description}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            {orderedBlocks(config).map((block) => {
              const compatibleZones = template.zones.filter((zone) => zone.allowedBlocks.includes(block.kind));
              const isMenu = block.kind === "menu";
              return (
                <article key={block.id} className="rounded-xl border bg-background p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-foreground">{blockLabels[block.kind]}</h3>
                      <p className="text-sm text-muted-foreground">Zone : {template.zones.find((zone) => zone.id === block.zone)?.label}</p>
                    </div>
                    <label className="flex items-center gap-2 text-sm font-medium">
                      <input
                        type="checkbox"
                        checked={block.enabled}
                        disabled={isMenu}
                        onChange={(event) => updateBlock(block.id, { enabled: event.target.checked })}
                      />
                      {isMenu ? "Obligatoire" : "Afficher"}
                    </label>
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]">
                    <Select value={block.zone} onValueChange={(zone) => setConfig((current) => current && moveBlockToZone(current, block.id, zone))}>
                      <SelectTrigger aria-label={`Zone pour ${blockLabels[block.kind]}`}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {compatibleZones.map((zone) => <SelectItem key={zone.id} value={zone.id}>{zone.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <div className="flex gap-1">
                      <Button type="button" size="icon" variant="outline" aria-label="Monter le bloc" onClick={() => setConfig((current) => current && reorderBlockInZone(current, block.id, "up"))}><ChevronUp className="h-4 w-4" /></Button>
                      <Button type="button" size="icon" variant="outline" aria-label="Descendre le bloc" onClick={() => setConfig((current) => current && reorderBlockInZone(current, block.id, "down"))}><ChevronDown className="h-4 w-4" /></Button>
                    </div>
                  </div>

                  {(block.kind === "hero" || block.kind === "promotion") && (
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1"><Label htmlFor={`${block.id}-title`}>Titre</Label><Input id={`${block.id}-title`} value={block.settings.title ?? ""} onChange={(event) => updateBlockText(block.id, "title", event.target.value)} /></div>
                      <div className="space-y-1"><Label htmlFor={`${block.id}-description`}>Texte</Label><Input id={`${block.id}-description`} value={block.settings.description ?? ""} onChange={(event) => updateBlockText(block.id, "description", event.target.value)} /></div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          <div className="flex flex-wrap justify-end gap-3 border-t pt-5">
            <Button type="button" variant="outline" onClick={() => setConfig(createDefaultPageConfig(config.templateId, restaurant))}>Réinitialiser ce modèle</Button>
            <Button type="button" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />} Enregistrer le brouillon
            </Button>
            <Button type="button" onClick={() => publishMutation.mutate()} disabled={publishMutation.isPending || revision === 0}>
              {publishMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />} Publier
            </Button>
          </div>
          {revision === 0 && <p className="text-sm text-muted-foreground">Enregistrez une première fois avant de publier.</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2 text-lg"><Check className="h-5 w-5 text-emerald-600" /> Aperçu de la composition</CardTitle></CardHeader>
        <CardContent className="overflow-hidden rounded-xl border p-0">
          <PublicPageRenderer
            restaurant={restaurant}
            config={config}
            renderMenu={() => <div id="menu" className="p-8 text-center text-sm text-muted-foreground">La carte, le panier et la commande s'afficheront ici.</div>}
          />
        </CardContent>
      </Card>
    </section>
  );
}
