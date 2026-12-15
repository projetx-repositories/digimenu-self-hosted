import type { MenuItem } from "@/components/menu/MenuItemCard";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";

interface MenuItemRecommendationsManagerProps {
  menuItemId: string;
  restaurantId: string;
  items: MenuItem[];
  value: string[];
  onChange: (recommendedMenuItemIds: string[]) => void;
  disabled?: boolean;
}

const MenuItemRecommendationsManager = ({
  menuItemId,
  restaurantId,
  items,
  value,
  onChange,
  disabled = false,
}: MenuItemRecommendationsManagerProps) => {
  const candidates = items.filter(
    (item) => item.id !== menuItemId && item.restaurant_id === restaurantId,
  );

  const toggle = (itemId: string, checked: boolean) => {
    if (checked) {
      if (value.length >= 4 || value.includes(itemId)) return;
      onChange([...value, itemId]);
      return;
    }
    onChange(value.filter((id) => id !== itemId));
  };

  return (
    <section className="space-y-3" aria-labelledby="recommended-pairings-title">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 id="recommended-pairings-title" className="font-semibold">3. Accompagnements conseillés</h3>
          <p className="text-sm text-muted-foreground">
            Choisissez jusqu’à quatre plats ou boissons séparés, ajoutés au panier à leur propre prix.
          </p>
        </div>
        <Badge variant="outline">{value.length}/4</Badge>
      </div>

      {candidates.length === 0 ? (
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          Aucun autre article n’est disponible pour ce restaurant.
        </p>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {candidates.map((item) => {
            const checked = value.includes(item.id);
            const limitReached = value.length >= 4 && !checked;
            return (
              <label
                key={item.id}
                className="flex cursor-pointer items-center gap-3 rounded-xl border bg-background p-3"
              >
                <Checkbox
                  aria-label={item.name}
                  checked={checked}
                  disabled={disabled || limitReached}
                  onCheckedChange={(next) => toggle(item.id, next === true)}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{item.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {item.price.toLocaleString()} FCFA
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      )}
    </section>
  );
};

export default MenuItemRecommendationsManager;
