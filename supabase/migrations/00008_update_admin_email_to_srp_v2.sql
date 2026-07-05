
-- Update admin email in auth.users
UPDATE auth.users
  SET email = 'admin@srp.me',
      email_confirmed_at = NOW(),
      updated_at = NOW()
  WHERE email = 'admin@ypay.com';

-- Update profiles table (no updated_at column)
UPDATE public.profiles
  SET email = 'admin@srp.me'
  WHERE email = 'admin@ypay.com';
