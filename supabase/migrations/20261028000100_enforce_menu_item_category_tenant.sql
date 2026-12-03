-- Prevent a menu item from referencing a category owned by another restaurant.
create or replace function public.enforce_menu_item_category_tenant()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.category_id is not null and not exists (
    select 1 from public.categories
    where id = new.category_id and restaurant_id = new.restaurant_id
  ) then
    raise exception 'La catégorie doit appartenir au même restaurant que le plat';
  end if;
  return new;
end;
$$;
create trigger menu_item_category_tenant
before insert or update of restaurant_id, category_id on public.menu_items
for each row execute function public.enforce_menu_item_category_tenant();
