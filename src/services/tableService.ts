
import { supabase } from "@/integrations/supabase/client";
import { Table } from "@/types/table";

/** Résout le restaurant_id courant via restaurant_members */
async function getRestaurantId(): Promise<string | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from('restaurant_members')
    .select('restaurant_id')
    .eq('user_id', user.id)
    .limit(1)
    .maybeSingle();

  if (data?.restaurant_id) return data.restaurant_id;

  // Fallback: premier restaurant existant
  const { data: rest } = await supabase
    .from('restaurants')
    .select('id')
    .limit(1)
    .maybeSingle();
  return rest?.id ?? null;
}

export const getTables = async (): Promise<Table[]> => {
  const restaurantId = await getRestaurantId();
  return getTablesForRestaurant(restaurantId);
};

export const getTablesForRestaurant = async (restaurantId: string | null): Promise<Table[]> => {
  let query = supabase
    .from('tables')
    .select('*')
    .order('number');

  if (restaurantId) {
    query = query.eq('restaurant_id', restaurantId);
  }

  const { data, error } = await query;
  if (error) throw error;

  return (data ?? []).map(table => ({
    id: table.id,
    number: table.number,
    name: table.name,
    restaurant_id: table.restaurant_id,
    is_active: table.is_active,
    created_at: table.created_at,
    updated_at: table.updated_at,
  }));
};

export const createTable = async (tableData: {
  number: string;
  name?: string;
}): Promise<Table> => {
  const restaurantId = await getRestaurantId();

  const { data, error } = await supabase
    .from('tables')
    .insert({
      number: tableData.number,
      name: tableData.name,
      is_active: true,
      restaurant_id: restaurantId,
    })
    .select()
    .single();

  if (error) throw error;

  return {
    id: data.id,
    number: data.number,
    name: data.name,
    restaurant_id: data.restaurant_id,
    is_active: data.is_active,
    created_at: data.created_at,
    updated_at: data.updated_at,
  };
};

export const updateTable = async (tableId: string, updates: Partial<{
  name: string;
  is_active: boolean;
  number: string;
}>): Promise<Table> => {
  const { data, error } = await supabase
    .from('tables')
    .update({
      name: updates.name,
      is_active: updates.is_active,
      number: updates.number,
    })
    .eq('id', tableId)
    .select()
    .single();

  if (error) throw error;

  return {
    id: data.id,
    number: data.number,
    name: data.name,
    restaurant_id: data.restaurant_id,
    is_active: data.is_active,
    created_at: data.created_at,
    updated_at: data.updated_at,
  };
};

export const deleteTable = async (tableId: string): Promise<void> => {
  const { error } = await supabase
    .from('tables')
    .delete()
    .eq('id', tableId);

  if (error) throw error;
};
