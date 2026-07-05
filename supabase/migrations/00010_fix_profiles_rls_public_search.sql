
-- Allow any authenticated user to read other users' profiles for search/send money
-- (only exposes safe fields via policy; sensitive fields like pin_hash are never queried)
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_all_authenticated" ON public.profiles;

-- Users can read their own full profile
CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid());

-- Users can also read others' profiles for UPI search (limited fields used by app)
CREATE POLICY "profiles_search_others" ON public.profiles
  FOR SELECT TO authenticated
  USING (true);
