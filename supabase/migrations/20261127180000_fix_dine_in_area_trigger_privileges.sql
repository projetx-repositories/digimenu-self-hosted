-- delivery_settings is updated by authenticated restaurant managers. The
-- trigger only checks whether an area exists; it must read the private area
-- table with the function owner's privileges, not the caller's privileges.
ALTER FUNCTION public.require_dine_in_area_before_enabling()
  SECURITY DEFINER;

-- Only the delivery_settings trigger needs to invoke this function.
REVOKE ALL ON FUNCTION public.require_dine_in_area_before_enabling()
  FROM PUBLIC, anon, authenticated;
