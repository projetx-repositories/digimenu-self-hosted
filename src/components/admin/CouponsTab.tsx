import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, TicketPercent, Trash2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import { deleteCoupon, listCoupons, saveCoupon, type CouponDraft, type RestaurantCoupon } from "@/services/couponService";
import CouponConditionsEditor from "./CouponConditionsEditor";

const emptyDraft: CouponDraft = {
  code: "", discount_type: "percent", discount_value: 10, minimum_total: 0, max_uses: null,
  starts_at: null, ends_at: null, is_active: true, max_uses_per_customer: null,
  allowed_delivery_methods: ["pickup", "delivery", "dine_in"], eligible_menu_item_ids: [],
  eligible_category_ids: [], valid_weekdays: [1, 2, 3, 4, 5, 6, 7],
  daily_start_time: null, daily_end_time: null, time_zone: "Africa/Brazzaville",
};
const toLocalInput = (value: string | null) => {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};
const fromLocalInput = (value: string) => value ? new Date(value).toISOString() : null;

export default function CouponsTab() {
  const { restaurantId } = useAuth();
  const client = useQueryClient();
  const key = ["restaurant-coupons", restaurantId];
  const { data: coupons = [], isLoading, error, refetch } = useQuery({ queryKey: key, queryFn: () => listCoupons(restaurantId!), enabled: !!restaurantId });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [draft, setDraft] = useState<CouponDraft>(emptyDraft);
  const save = useMutation({
    mutationFn: () => saveCoupon(restaurantId!, draft, editingId ?? undefined),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: key }); setEditingId(null); setIsCreating(false); setDraft(emptyDraft); toast.success("Code promo enregistré"); },
    onError: (cause: Error) => toast.error(cause.message.includes("duplicate") ? "Ce code existe déjà." : "Enregistrement impossible. Vérifiez les informations."),
  });
  const remove = useMutation({
    mutationFn: (id: string) => deleteCoupon(restaurantId!, id),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: key }); toast.success("Code supprimé"); },
    onError: () => toast.error("Ce code a peut-être déjà servi. Désactivez-le."),
  });
  const edit = (coupon: RestaurantCoupon) => {
    setEditingId(coupon.id); setIsCreating(false);
    setDraft({ code: coupon.code, discount_type: coupon.discount_type, discount_value: coupon.discount_value, minimum_total: coupon.minimum_total, max_uses: coupon.max_uses, starts_at: coupon.starts_at, ends_at: coupon.ends_at, is_active: coupon.is_active,
      max_uses_per_customer: coupon.max_uses_per_customer, allowed_delivery_methods: coupon.allowed_delivery_methods,
      eligible_menu_item_ids: coupon.eligible_menu_item_ids, eligible_category_ids: coupon.eligible_category_ids,
      valid_weekdays: coupon.valid_weekdays, daily_start_time: coupon.daily_start_time,
      daily_end_time: coupon.daily_end_time, time_zone: coupon.time_zone });
  };
  const showForm = isCreating || editingId !== null;
  const valid = /^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(draft.code.trim().toUpperCase())
    && Number.isInteger(draft.discount_value) && draft.discount_value > 0
    && (draft.discount_type !== "percent" || draft.discount_value <= 100)
    && Number.isInteger(draft.minimum_total) && draft.minimum_total >= 0
    && (draft.max_uses === null || (Number.isInteger(draft.max_uses) && draft.max_uses > 0))
    && (editingId === null || draft.max_uses === null || draft.max_uses >= (coupons.find(c => c.id === editingId)?.used_count ?? 0))
    && (!draft.starts_at || !draft.ends_at || draft.ends_at > draft.starts_at)
    && (draft.max_uses_per_customer === null || (Number.isInteger(draft.max_uses_per_customer) && draft.max_uses_per_customer > 0))
    && draft.allowed_delivery_methods.length > 0 && draft.valid_weekdays.length > 0
    && ((!draft.daily_start_time && !draft.daily_end_time) || Boolean(draft.daily_start_time && draft.daily_end_time && draft.daily_start_time < draft.daily_end_time));

  return <div className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-4"><div><h2 className="text-xl font-semibold">Codes promo</h2><p className="mt-1 text-sm text-muted-foreground">Créez des réductions valables uniquement pour votre restaurant.</p></div>
      {!showForm && <Button type="button" onClick={() => { setDraft(emptyDraft); setIsCreating(true); }} className="gap-2"><Plus className="h-4 w-4" /> Nouveau code</Button>}</div>
    {showForm && <Card><CardContent className="space-y-5 pt-6"><div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-2"><Label htmlFor="coupon-code">Code</Label><Input id="coupon-code" autoComplete="off" maxLength={32} value={draft.code} placeholder="BIENVENUE10" onChange={e => setDraft({ ...draft, code: e.target.value.toUpperCase() })} /></div>
      <div className="space-y-2"><Label htmlFor="coupon-type">Type de réduction</Label><select id="coupon-type" className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={draft.discount_type} onChange={e => setDraft({ ...draft, discount_type: e.target.value })}><option value="percent">Pourcentage</option><option value="fixed">Montant fixe (FCFA)</option></select></div>
      <div className="space-y-2"><Label htmlFor="coupon-value">Valeur {draft.discount_type === "percent" ? "(%)" : "(FCFA)"}</Label><Input id="coupon-value" type="number" min="1" max={draft.discount_type === "percent" ? "100" : undefined} value={draft.discount_value} onChange={e => setDraft({ ...draft, discount_value: Number(e.target.value) })} /></div>
      <div className="space-y-2"><Label htmlFor="coupon-minimum">Panier minimum (FCFA)</Label><Input id="coupon-minimum" type="number" min="0" value={draft.minimum_total} onChange={e => setDraft({ ...draft, minimum_total: Number(e.target.value) })} /></div>
      <div className="space-y-2"><Label htmlFor="coupon-uses">Nombre maximal d'utilisations</Label><Input id="coupon-uses" type="number" min="1" placeholder="Sans limite" value={draft.max_uses ?? ""} onChange={e => setDraft({ ...draft, max_uses: e.target.value ? Number(e.target.value) : null })} /></div>
      <div className="flex items-end gap-3 pb-2"><Switch id="coupon-active" checked={draft.is_active} onCheckedChange={is_active => setDraft({ ...draft, is_active })} /><Label htmlFor="coupon-active">Code actif</Label></div>
      <div className="space-y-2"><Label htmlFor="coupon-start">Début (facultatif)</Label><Input id="coupon-start" type="datetime-local" value={toLocalInput(draft.starts_at)} onChange={e => setDraft({ ...draft, starts_at: fromLocalInput(e.target.value) })} /></div>
      <div className="space-y-2"><Label htmlFor="coupon-end">Fin (facultative)</Label><Input id="coupon-end" type="datetime-local" value={toLocalInput(draft.ends_at)} onChange={e => setDraft({ ...draft, ends_at: fromLocalInput(e.target.value) })} /></div>
    </div>{restaurantId && <CouponConditionsEditor restaurantId={restaurantId} draft={draft} onChange={setDraft} />}<div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => { setIsCreating(false); setEditingId(null); }}>Annuler</Button><Button type="button" disabled={!valid || save.isPending} onClick={() => save.mutate()}>{save.isPending ? "Enregistrement…" : "Enregistrer"}</Button></div></CardContent></Card>}
    {isLoading ? <div className="h-32 animate-pulse rounded-lg bg-muted motion-reduce:animate-none" aria-label="Chargement des codes" />
      : error ? <div role="alert" className="rounded-lg border p-5 text-sm">Impossible de charger les codes. <Button variant="link" onClick={() => void refetch()}>Réessayer</Button></div>
      : coupons.length === 0 ? <Card><CardContent className="flex flex-col items-center py-12 text-center"><TicketPercent className="h-8 w-8 text-muted-foreground" /><p className="mt-3 font-medium">Aucun code promo</p><p className="mt-1 text-sm text-muted-foreground">Créez votre premier code pour proposer une réduction.</p></CardContent></Card>
      : <div className="grid gap-3">{coupons.map(coupon => <Card key={coupon.id}><CardContent className="flex flex-wrap items-center justify-between gap-4 py-4"><div><div className="flex items-center gap-2"><span className="font-semibold tracking-wide">{coupon.code}</span><span className={`rounded-full px-2 py-0.5 text-xs ${coupon.is_active ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>{coupon.is_active ? "Actif" : "Inactif"}</span></div><p className="mt-1 text-sm text-muted-foreground">{coupon.discount_type === "percent" ? `${coupon.discount_value} %` : `${coupon.discount_value.toLocaleString()} FCFA`} de réduction · {coupon.used_count}{coupon.max_uses ? ` / ${coupon.max_uses}` : ""} utilisation{coupon.used_count > 1 ? "s" : ""}{coupon.max_uses_per_customer ? ` · ${coupon.max_uses_per_customer} par client` : ""}</p></div><div className="flex gap-2"><Button type="button" variant="outline" size="sm" onClick={() => edit(coupon)}>Modifier</Button>{coupon.used_count === 0 && <Button type="button" variant="ghost" size="icon" aria-label={`Supprimer ${coupon.code}`} disabled={remove.isPending} onClick={() => remove.mutate(coupon.id)}><Trash2 className="h-4 w-4" /></Button>}</div></CardContent></Card>)}</div>}
  </div>;
}
