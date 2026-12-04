-- The signup trigger function is SECURITY DEFINER. It must not be callable as
-- an RPC by browser roles, even though Postgres checks the trigger function
-- privilege through the trigger owner rather than the caller.

revoke all on function public.handle_new_user() from public;
revoke all on function public.handle_new_user() from anon;
revoke all on function public.handle_new_user() from authenticated;
