-- Match delivery_settings: only an owner or admin may change the area.
CREATE FUNCTION public.enforce_geofence_manager()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.can_manage_restaurant(NEW.restaurant_id) THEN
    RAISE EXCEPTION 'Seul un responsable du restaurant peut modifier le périmètre';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER enforce_geofence_manager_before_write
BEFORE INSERT OR UPDATE ON public.dine_in_geofences
FOR EACH ROW EXECUTE FUNCTION public.enforce_geofence_manager();
REVOKE ALL ON FUNCTION public.enforce_geofence_manager() FROM PUBLIC, anon, authenticated;
