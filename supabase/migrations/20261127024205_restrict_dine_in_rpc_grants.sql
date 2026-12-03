-- This project's default function privileges grant EXECUTE to anon directly.
-- Revoking PUBLIC alone does not remove that explicit grant.
REVOKE EXECUTE ON FUNCTION public.issue_rotating_dine_in_token(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.authorize_table_session(uuid,text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_table_session_authorization(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_dine_in_geofence(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.save_dine_in_geofence(uuid,jsonb) FROM anon;
REVOKE EXECUTE ON FUNCTION public.authorize_table_session_by_location(uuid,double precision,double precision,double precision,timestamptz) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_table_session_location_authorization(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.create_order_atomic(uuid,text,text,text,text,text,uuid,jsonb) FROM anon;
REVOKE EXECUTE ON FUNCTION public.review_dine_in_order(uuid,boolean) FROM anon;
REVOKE EXECUTE ON FUNCTION public.settle_table_session(uuid) FROM anon;
