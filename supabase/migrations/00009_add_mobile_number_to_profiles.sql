
-- Add mobile_number column to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS mobile_number text;

-- Update the handle_new_user trigger to keep existing logic
-- (UPI will be updated at registration when mobile is provided)
-- Add a function to update UPI ID when mobile number is set
CREATE OR REPLACE FUNCTION public.update_upi_from_mobile(
  p_user_id uuid,
  p_mobile text
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  clean_mobile text;
BEGIN
  -- Clean mobile: digits only, take last 10
  clean_mobile := regexp_replace(p_mobile, '[^0-9]', '', 'g');
  clean_mobile := right(clean_mobile, 10);
  -- Update profile
  UPDATE public.profiles
  SET mobile_number = clean_mobile,
      upi_id = clean_mobile || '@ypay'
  WHERE id = p_user_id;
  -- Update wallets
  UPDATE public.wallets
  SET upi_id = clean_mobile || '@ypay'
  WHERE user_id = p_user_id AND type = 'main';
END;
$$;

GRANT EXECUTE ON FUNCTION public.update_upi_from_mobile TO authenticated;
