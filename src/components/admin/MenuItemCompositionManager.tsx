import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { MenuItemVariantGroup } from "@/features/menu-composition/types";
import { queryKeys } from "@/lib/queryKeys";
import {
  getMenuItemComposition,
  saveMenuItemVariantGroup,
  setMenuItemVariantDefaultSelection,
} from "@/services/menuCompositionService";
import { toast } from "sonner";

interface MenuItemCompositionManagerProps {
  menuItemId: string;
  menuItemName: string;
}

const GroupEditor = ({
  group,
  menuItemId,
  onSaved,
}: {
  group: MenuItemVariantGroup;
  menuItemId: string;
  onSaved: () => Promise<void>;
}) => {
  const [minimum, setMinimum] = useState(group.minSelections);
  const [maximum, setMaximum] = useState(group.maxSelections);
  const [allowsSelection, setAllowsSelection] = useState(group.allowsCustomerSelection);
  const [optionType, setOptionType] = useState(group.optionType ?? "supplement");
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    setMinimum(group.minSelections);
    setMaximum(group.maxSelections);
    setAllowsSelection(group.allowsCustomerSelection);
    setOptionType(group.optionType ?? "supplement");
  }, [group]);

  const saveMutation = useMutation({
    mutationFn: () => saveMenuItemVariantGroup({
      id: group.id,
      menuItemId,
      category: group.category,
      optionType,
      minSelections: minimum,
      maxSelections: maximum,
      allowsCustomerSelection: allowsSelection,
      displayOrder: group.displayOrder,
    }),
    onSuccess: async () => {
      await onSaved();
      toast.success(`Composition « ${group.category} » enregistrée`);
    },
    onError: () => toast.error("Impossible d’enregistrer ce groupe de composition"),
  });

  const defaultMutation = useMutation({
    mutationFn: ({ linkId, selected }: { linkId: string; selected: boolean }) =>
      setMenuItemVariantDefaultSelection(linkId, selected),
    onSuccess: onSaved,
    onError: () => toast.error("Impossible de modifier la composition incluse"),
  });

  const save = () => {
    if (minimum < 0 || maximum < minimum) {
      setValidationError("Le maximum doit être supérieur ou égal au minimum.");
      return;
    }
    setValidationError(null);
    saveMutation.mutate();
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex flex-wrap items-center gap-2 text-base">
          {group.category}
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
            {optionType === "composition" ? "Composition incluse" : "Supplément payant"}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Comment ce groupe est-il facturé ?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {([
              ["composition", "Composition incluse", "Ingrédients compris dans le prix du plat."],
              ["supplement", "Supplément payant", "Le prix de chaque choix sélectionné s’ajoute au plat."],
            ] as const).map(([type, title, description]) => (
              <button
                key={type}
                type="button"
                aria-pressed={optionType === type}
                onClick={() => setOptionType(type)}
                className={`min-h-20 rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${optionType === type ? "border-primary bg-primary/5" : "bg-background hover:bg-muted/60"}`}
              >
                <span className="block text-sm font-semibold">{title}</span>
                <span className="mt-1 block text-xs leading-5 text-muted-foreground">{description}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor={`minimum-${group.id}`}>Minimum {group.category}</Label>
            <Input
              id={`minimum-${group.id}`}
              aria-label={`Minimum ${group.category}`}
              type="number"
              min={0}
              max={group.options.length}
              value={minimum}
              onChange={(event) => setMinimum(Number(event.target.value))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`maximum-${group.id}`}>Maximum {group.category}</Label>
            <Input
              id={`maximum-${group.id}`}
              aria-label={`Maximum ${group.category}`}
              type="number"
              min={0}
              max={Math.max(1, group.options.length)}
              value={maximum}
              onChange={(event) => setMaximum(Number(event.target.value))}
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-xl border p-4">
          <div>
            <Label htmlFor={`customer-selection-${group.id}`}>
              {optionType === "composition" ? "Le client peut retirer des ingrédients" : "Le client peut choisir ces suppléments"}
            </Label>
            <p className="text-xs text-muted-foreground">
              {optionType === "composition"
                ? "Retirer un ingrédient ne réduit pas le prix du plat."
                : "Seuls les suppléments sélectionnés sont facturés."}
            </p>
          </div>
          <Switch
            id={`customer-selection-${group.id}`}
            aria-label={`Le client peut modifier ${group.category}`}
            checked={allowsSelection}
            onCheckedChange={setAllowsSelection}
          />
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium">
            {optionType === "composition" ? "Ingrédients inclus par défaut" : "Suppléments sélectionnés par défaut"}
          </p>
          {group.options.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucune option liée à ce groupe.</p>
          ) : group.options.map((option) => (
            <label key={option.linkId} className="flex items-center justify-between rounded-lg border p-3">
              <span className="flex items-center gap-3">
                <Checkbox
                  aria-label={`${option.name} incluse par défaut`}
                  checked={option.isDefaultSelected}
                  disabled={defaultMutation.isPending}
                  onCheckedChange={(checked) =>
                    defaultMutation.mutate({ linkId: option.linkId, selected: checked === true })
                  }
                />
                <span className="text-sm font-medium">{option.name}</span>
              </span>
              <span className="text-xs text-muted-foreground">
                {optionType === "composition" || option.price <= 0
                  ? "Inclus dans le prix"
                  : `+${option.price.toLocaleString()} FCFA`}
              </span>
            </label>
          ))}
        </div>

        {validationError && <p className="text-sm text-destructive">{validationError}</p>}
        <Button
          type="button"
          aria-label={`Enregistrer ${group.category}`}
          disabled={saveMutation.isPending}
          onClick={save}
        >
          Enregistrer le groupe
        </Button>
      </CardContent>
    </Card>
  );
};

const MenuItemCompositionManager = ({
  menuItemId,
  menuItemName,
}: MenuItemCompositionManagerProps) => {
  const queryClient = useQueryClient();
  const queryKey = queryKeys.admin.menuItemVariants(menuItemId);
  const { data: groups = [], isLoading, error } = useQuery({
    queryKey: [...queryKey, "composition"],
    queryFn: () => getMenuItemComposition(menuItemId),
  });

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: [...queryKey, "composition"] });
  };

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Chargement de la composition…</p>;
  }
  if (error) {
    return <p className="text-sm text-destructive">Impossible de charger la composition du plat.</p>;
  }

  return (
    <section className="space-y-4" aria-labelledby="composition-title">
      <div>
        <h2 id="composition-title" className="text-lg font-semibold">2. Type et règles de facturation</h2>
        <p className="text-sm font-medium text-muted-foreground">Pour {menuItemName}</p>
        <p className="text-sm text-muted-foreground">
          La catégorie (« Ingrédients », « Suppléments ») nomme le groupe. Classez les ingrédients en composition incluse et les extras en supplément payant. Les combos de plats et boissons se règlent séparément ci-dessous.
        </p>
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
          Les groupes existants restent des suppléments par défaut pour conserver leurs anciens prix. Passez en « Composition incluse » les groupes d’ingrédients compris dans le plat.
        </p>
      </div>
      {groups.length === 0 ? (
        <p className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground">
          Ajoutez d’abord des options au plat. Vous pourrez ensuite classer chaque groupe en composition incluse ou en supplément payant.
        </p>
      ) : groups.map((group) => (
        <GroupEditor key={group.id} group={group} menuItemId={menuItemId} onSaved={refresh} />
      ))}
    </section>
  );
};

export default MenuItemCompositionManager;
