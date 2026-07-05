
-- Add referred_by column to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS referred_by uuid REFERENCES public.profiles(id);

-- Referral bonus: ₹50 to both referrer and new user
CREATE OR REPLACE FUNCTION public.apply_referral_bonus(
  p_referrer_id uuid,
  p_new_user_id  uuid
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_referrer_wallet_id uuid;
  v_new_user_wallet_id uuid;
BEGIN
  SELECT id INTO v_referrer_wallet_id FROM public.wallets WHERE user_id = p_referrer_id AND type = 'main' LIMIT 1;
  SELECT id INTO v_new_user_wallet_id  FROM public.wallets WHERE user_id = p_new_user_id  AND type = 'main' LIMIT 1;

  IF v_referrer_wallet_id IS NOT NULL THEN
    UPDATE public.wallets SET balance = balance + 50 WHERE id = v_referrer_wallet_id;
    INSERT INTO public.notifications(user_id, type, title, message, amount)
      VALUES (p_referrer_id, 'admin_credit', 'Referral Bonus!', 'You earned ₹50 for referring a new user!', 50);
  END IF;

  IF v_new_user_wallet_id IS NOT NULL THEN
    UPDATE public.wallets SET balance = balance + 50 WHERE id = v_new_user_wallet_id;
    INSERT INTO public.notifications(user_id, type, title, message, amount)
      VALUES (p_new_user_id, 'admin_credit', 'Welcome Bonus!', 'You received ₹50 referral bonus!', 50);
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.apply_referral_bonus TO authenticated;
