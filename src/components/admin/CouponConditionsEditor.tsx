import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getAdminMenu } from "@/services/menuService";
import type { CouponDraft } from "@/services/couponService";

const modes = [
  { value: "pickup", label: "À emporter" },
  { value: "delivery", label: "Livraison" },
  { value: "dine_in", label: "Sur place" },
] as const;
const weekdays = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const timeZones = ["Africa/Brazzaville", "Africa/Kinshasa", "Africa/Douala", "Africa/Abidjan", "Africa/Dakar", "Europe/Paris"];

function toggleValue<T>(values: T[], value: T): T[] {
  return values.includes(value) ? values.filter(item => item !== value) : [...values, value];
}

interface Props {
  restaurantId: string;
  draft: CouponDraft;
  onChange: (next: CouponDraft) => void;
}

export default function CouponConditionsEditor({ restaurantId, draft, onChange }: Props) {
  const [search, setSearch] = useState("");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["coupon-catalog", restaurantId], queryFn: () => getAdminMenu(restaurantId),
  });
  const menuItems = (data?.menuItems ?? []).filter(item => item.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()));

  return <div className="space-y-6 border-t border-border pt-5">
    <div><h3 className="text-base font-semibold">Conditions d'utilisation</h3><p className="mt-1 text-sm text-muted-foreground">Laissez une condition vide pour ne pas la limiter.</p></div>

    <div className="grid gap-5 sm:grid-cols-2">
      <div className="space-y-2"><Label htmlFor="coupon-per-customer">Utilisations par client</Label>
        <Input id="coupon-per-customer" type="number" min="1" placeholder="Sans limite" value={draft.max_uses_per_customer ?? ""}
          onChange={event => onChange({ ...draft, max_uses_per_customer: event.target.value ? Number(event.target.value) : null })} />
        <p className="text-xs text-muted-foreground">Contrôle par numéro déclaré et session de l'appareil.</p>
      </div>
      <fieldset className="space-y-2"><legend className="text-sm font-medium">Modes de commande</legend>
        <div className="flex flex-wrap gap-3">{modes.map(mode => <label key={mode.value} className="flex min-h-10 items-center gap-2 rounded-md border border-border px-3 text-sm">
          <Checkbox checked={draft.allowed_delivery_methods.includes(mode.value)} onCheckedChange={() => onChange({ ...draft, allowed_delivery_methods: toggleValue(draft.allowed_delivery_methods, mode.value) })} />{mode.label}
        </label>)}</div>
      </fieldset>
    </div>

    <fieldset className="space-y-2"><legend className="text-sm font-medium">Jours autorisés</legend>
      <div className="flex flex-wrap gap-2">{weekdays.map((day, index) => <label key={day} className="flex min-h-10 items-center gap-2 rounded-md border border-border px-3 text-sm">
        <Checkbox checked={draft.valid_weekdays.includes(index + 1)} onCheckedChange={() => onChange({ ...draft, valid_weekdays: toggleValue(draft.valid_weekdays, index + 1).sort() })} />{day}
      </label>)}</div>
    </fieldset>

    <div className="grid gap-4 sm:grid-cols-3">
      <div className="space-y-2"><Label htmlFor="coupon-hour-start">À partir de</Label><Input id="coupon-hour-start" type="time" value={draft.daily_start_time?.slice(0, 5) ?? ""} onChange={event => onChange({ ...draft, daily_start_time: event.target.value || null })} /></div>
      <div className="space-y-2"><Label htmlFor="coupon-hour-end">Jusqu'à</Label><Input id="coupon-hour-end" type="time" value={draft.daily_end_time?.slice(0, 5) ?? ""} onChange={event => onChange({ ...draft, daily_end_time: event.target.value || null })} /></div>
      <div className="space-y-2"><Label htmlFor="coupon-time-zone">Fuseau horaire du restaurant</Label><select id="coupon-time-zone" value={draft.time_zone} onChange={event => onChange({ ...draft, time_zone: event.target.value })} className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
        {[...new Set([...timeZones, draft.time_zone])].map(zone => <option key={zone} value={zone}>{zone}</option>)}
      </select></div>
    </div>
    <p className="text-xs text-muted-foreground">Les créneaux doivent commencer et finir le même jour. Laissez les deux heures vides pour toute la journée.</p>

    <div className="space-y-3"><div><h4 className="text-sm font-medium">Panier éligible</h4><p className="mt-1 text-xs text-muted-foreground">Si vous sélectionnez des catégories ou des plats, le panier doit en contenir au moins un. La réduction s'applique ensuite au total du panier.</p></div>
      {isLoading ? <div className="h-20 animate-pulse rounded-md bg-muted motion-reduce:animate-none" aria-label="Chargement de la carte" />
        : error ? <button type="button" className="text-sm text-primary underline" onClick={() => void refetch()}>Impossible de charger la carte. Réessayer</button>
        : <div className="grid gap-4 sm:grid-cols-2">
          <fieldset className="space-y-2"><legend className="text-sm font-medium">Catégories</legend><div className="max-h-40 space-y-1 overflow-y-auto rounded-md border border-border p-2">
            {(data?.categories ?? []).map(category => <label key={category.id} className="flex min-h-9 items-center gap-2 rounded px-2 text-sm hover:bg-muted"><Checkbox checked={draft.eligible_category_ids.includes(category.id)} onCheckedChange={() => onChange({ ...draft, eligible_category_ids: toggleValue(draft.eligible_category_ids, category.id) })} />{category.name}</label>)}
            {!data?.categories.length && <p className="p-2 text-sm text-muted-foreground">Aucune catégorie</p>}
          </div></fieldset>
          <fieldset className="space-y-2"><legend className="text-sm font-medium">Plats précis</legend><Input aria-label="Rechercher un plat" placeholder="Rechercher un plat" value={search} onChange={event => setSearch(event.target.value)} /><div className="max-h-40 space-y-1 overflow-y-auto rounded-md border border-border p-2">
            {menuItems.map(item => <label key={item.id} className="flex min-h-9 items-center gap-2 rounded px-2 text-sm hover:bg-muted"><Checkbox checked={draft.eligible_menu_item_ids.includes(item.id)} onCheckedChange={() => onChange({ ...draft, eligible_menu_item_ids: toggleValue(draft.eligible_menu_item_ids, item.id) })} />{item.name}</label>)}
            {!menuItems.length && <p className="p-2 text-sm text-muted-foreground">Aucun plat trouvé</p>}
          </div></fieldset>
        </div>}
    </div>
  </div>;
}
