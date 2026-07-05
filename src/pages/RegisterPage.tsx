import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Wallet, ArrowLeft, ArrowRight, Mail, Lock, User, Calendar,
  Eye, EyeOff, CheckCircle, AlertCircle, Shield, Camera, Upload, Phone, Gift
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/db/supabase';
import { toast } from 'sonner';
import emailjs from '@emailjs/browser';

const EMAILJS_SERVICE_ID = 'service_9m2jhrm';
const EMAILJS_TEMPLATE_ID = 'template_ng47mgy';
const EMAILJS_PUBLIC_KEY  = '911PaP_ohTEL--HIZs5gh';

const STEPS = ['Email', 'Verify', 'Password', 'Profile'];

function StepIndicator({ step }: { step: number }) {
  return (
    <div className="flex items-center justify-center gap-2 mb-8">
      {STEPS.map((s, i) => (
        <React.Fragment key={s}>
          <div className={`flex items-center gap-1.5 ${i <= step ? 'text-primary' : 'text-muted-foreground'}`}>
            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-all ${
              i < step ? 'bg-primary border-primary text-primary-foreground'
              : i === step ? 'border-primary text-primary bg-primary/10'
              : 'border-border text-muted-foreground'}`}>
              {i < step ? <CheckCircle className="w-3.5 h-3.5" /> : i + 1}
            </div>
            <span className="hidden md:inline text-xs font-medium">{s}</span>
          </div>
          {i < STEPS.length - 1 && <div className={`flex-1 h-px max-w-8 ${i < step ? 'bg-primary' : 'bg-border'}`} />}
        </React.Fragment>
      ))}
    </div>
  );
}

function ErrorBox({ msg }: { msg: string }) {
  return (
    <div className="flex items-center gap-2 p-3 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-sm">
      <AlertCircle className="w-4 h-4 shrink-0" />{msg}
    </div>
  );
}

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState(0);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState(['','','','','','']);
  const [sentOtp, setSentOtp] = useState('');
  const [resendTimer, setResendTimer] = useState(0);
  const [password, setPassword] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [fullName, setFullName] = useState('');
  const [dob, setDob] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const id = setTimeout(() => setResendTimer(t => t - 1), 1000);
    return () => clearTimeout(id);
  }, [resendTimer]);

  async function sendOtpEmail(toEmail: string, code: string) {
    const name = toEmail.split('@')[0];
    const params = {
      to_email: toEmail, email: toEmail, user_email: toEmail,
      otp_code: code, otp: code, code, passcode: code,
      to_name: name, user_name: name, name,
      message: `Your YourPay OTP is: ${code}. Valid for 10 minutes. Do not share this code.`,
    };
    try {
      await emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, params, { publicKey: EMAILJS_PUBLIC_KEY });
    } catch (err) {
      console.error('EmailJS error:', err);
      // Don't block registration if email fails
    }
  }

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!email || !/\S+@\S+\.\S+/.test(email)) { setError('Enter a valid email.'); return; }
    setLoading(true); setError('');
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setSentOtp(code);
    await sendOtpEmail(email, code);
    toast.success('OTP sent to your email. Check inbox and spam folder.');
    setResendTimer(60);
    setStep(1);
    setLoading(false);
  }

  function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault(); setError('');
    const entered = otp.join('');
    if (entered.length < 6) { setError('Enter all 6 digits.'); return; }
    if (entered === sentOtp) {
      toast.success('Email verified!');
      setStep(2);
    } else {
      setError('Incorrect OTP. Check your email and try again.');
    }
  }

  function handleOtpChange(i: number, val: string) {
    if (!/^\d?$/.test(val)) return;
    const next = [...otp]; next[i] = val;
    setOtp(next);
    if (val && i < 5) otpRefs.current[i + 1]?.focus();
    if (!val && i > 0) otpRefs.current[i - 1]?.focus();
  }

  async function handleResendOtp() {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setSentOtp(code);
    await sendOtpEmail(email, code);
    toast.success('New OTP sent! Check inbox and spam folder.');
    setResendTimer(60);
  }

  function handlePassword(e: React.FormEvent) {
    e.preventDefault(); setError('');
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return; }
    if (password !== confirmPass) { setError('Passwords do not match.'); return; }
    setStep(3);
  }

  function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast.error('Image must be under 5MB.'); return; }
    setAvatarFile(file);
    const reader = new FileReader();
    reader.onload = ev => setAvatarPreview(ev.target?.result as string);
    reader.readAsDataURL(file);
  }

  async function uploadAvatar(userId: string): Promise<string> {
    if (!avatarFile) return '';
    setUploadingAvatar(true);
    const ext = avatarFile.name.split('.').pop() || 'jpg';
    const path = `${userId}/avatar.${ext}`;
    const { error: upErr } = await supabase.storage.from('avatars').upload(path, avatarFile, { upsert: true, contentType: avatarFile.type });
    setUploadingAvatar(false);
    if (upErr) { toast.error('Avatar upload failed; continuing without photo.'); return ''; }
    const { data } = supabase.storage.from('avatars').getPublicUrl(path);
    return data.publicUrl;
  }

  async function handleProfile(e: React.FormEvent) {
    e.preventDefault(); setError('');
    if (!fullName.trim()) { setError('Full name is required.'); return; }
    if (!dob) { setError('Date of birth is required.'); return; }
    if (pin.length !== 4) { setError('PIN must be 4 digits.'); return; }
    if (pin !== confirmPin) { setError('PINs do not match.'); return; }
    setLoading(true);

    const res = await register({ email, password, fullName, dob, pin });
    if (!res.success) {
      setError(res.error || 'Registration failed.');
      setLoading(false);
      return;
    }

    const { data: { user: authUser } } = await supabase.auth.getUser();

    if (authUser) {
      // Update UPI from mobile if provided
      if (mobileNumber.replace(/\D/g, '').length >= 10) {
        try {
          await supabase.rpc('update_upi_from_mobile', {
            p_user_id: authUser.id,
            p_mobile: mobileNumber,
          });
        } catch { /* non-critical */ }
      }

      // Upload avatar
      if (avatarFile) {
        const url = await uploadAvatar(authUser.id);
        if (url) {
          try { await supabase.from('profiles').update({ avatar_url: url }).eq('id', authUser.id); } catch { /* non-critical */ }
        }
      }

      // Apply referral code
      if (referralCode.trim()) {
        const { data: referrer } = await supabase
          .from('profiles').select('id').eq('referral_code', referralCode.trim()).maybeSingle();
        if (referrer) {
          try { await supabase.from('profiles').update({ referred_by: referrer.id }).eq('id', authUser.id); } catch { /* non-critical */ }
          try {
            await supabase.rpc('apply_referral_bonus', {
              p_referrer_id: referrer.id,
              p_new_user_id: authUser.id,
            });
          } catch { /* non-critical */ }
          toast.success('Referral applied! ₹50 bonus credited to your wallet 🎁');
        } else {
          toast.warning('Referral code not found. Continuing without it.');
        }
      }
    }

    toast.success('Account created! Welcome to YourPay 🎉');
    navigate('/dashboard');
  }

  const passwordStrength = password.length === 0 ? 0 : password.length < 6 ? 1 : password.length < 10 ? 2 : 3;
  const strengthColors = ['', 'bg-destructive', 'bg-warning', 'bg-accent'];
  const strengthLabels = ['', 'Weak', 'Medium', 'Strong'];

  return (
    <div className="dark min-h-screen bg-background flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[400px] h-[400px] bg-primary/5 rounded-full blur-3xl pointer-events-none" />

      <div className="relative w-full max-w-md">
        <div className="text-center mb-6">
          <Link to="/" className="inline-flex items-center gap-2 mb-4">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
              <Wallet className="w-5 h-5 text-primary-foreground" />
            </div>
            <span className="text-2xl font-bold gradient-text">YourPay</span>
          </Link>
          <h1 className="text-2xl font-bold text-foreground">Create your account</h1>
          <p className="text-muted-foreground text-sm mt-1">Join millions using YourPay</p>
        </div>

        <StepIndicator step={step} />

        <div className="bg-card border border-border rounded-2xl p-6 animate-scale-in">
          {/* Step 0: Email */}
          {step === 0 && (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-foreground mb-1">Enter your email</h2>
                <p className="text-muted-foreground text-sm">We'll send a 6-digit OTP to verify it.</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-sm font-normal text-foreground">Email Address</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input id="email" type="email" placeholder="you@example.com" value={email}
                    onChange={e => setEmail(e.target.value)} className="pl-9 bg-secondary/50 border-border text-foreground" required />
                </div>
              </div>
              {error && <ErrorBox msg={error} />}
              <Button type="submit" className="w-full glow-btn gap-2" disabled={loading}>
                {loading ? 'Sending OTP…' : <><ArrowRight className="w-4 h-4" /> Send OTP</>}
              </Button>
            </form>
          )}

          {/* Step 1: OTP Verification */}
          {step === 1 && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-foreground mb-1">Verify your email</h2>
                <p className="text-muted-foreground text-sm">Enter the 6-digit OTP sent to <strong className="text-foreground">{email}</strong>. Check your spam folder too.</p>
              </div>
              <div className="flex gap-2 justify-center">
                {otp.map((v, i) => (
                  <input
                    key={i}
                    ref={el => { otpRefs.current[i] = el; }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={v}
                    onChange={e => handleOtpChange(i, e.target.value)}
                    onKeyDown={e => { if (e.key === 'Backspace' && !otp[i]) { e.preventDefault(); if (i > 0) otpRefs.current[i-1]?.focus(); } }}
                    className="w-11 h-12 text-center text-xl font-bold bg-secondary/50 border border-border rounded-xl text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all"
                  />
                ))}
              </div>
              {error && <ErrorBox msg={error} />}
              <Button type="submit" className="w-full glow-btn gap-2">
                <CheckCircle className="w-4 h-4" /> Verify OTP
              </Button>
              <div className="text-center text-sm text-muted-foreground">
                {resendTimer > 0 ? (
                  <span>Resend in <strong className="text-foreground">{resendTimer}s</strong></span>
                ) : (
                  <button type="button" onClick={handleResendOtp} className="text-primary hover:underline font-medium">Resend OTP</button>
                )}
              </div>
              <button type="button" onClick={() => setStep(0)} className="w-full text-sm text-muted-foreground hover:text-foreground flex items-center justify-center gap-1">
                <ArrowLeft className="w-3.5 h-3.5" /> Back
              </button>
            </form>
          )}

          {/* Step 2: Password */}
          {step === 2 && (
            <form onSubmit={handlePassword} className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-foreground mb-1">Set your password</h2>
                <p className="text-muted-foreground text-sm">Choose a strong password (min. 8 characters).</p>
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm font-normal text-foreground">Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input type={showPass ? 'text' : 'password'} placeholder="••••••••" value={password}
                    onChange={e => setPassword(e.target.value)} className="pl-9 pr-10 bg-secondary/50 border-border text-foreground" required />
                  <button type="button" onClick={() => setShowPass(s => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {password && (
                  <div className="flex gap-1 mt-1.5">
                    {[1,2,3].map(l => (
                      <div key={l} className={`flex-1 h-1.5 rounded-full ${l <= passwordStrength ? strengthColors[passwordStrength] : 'bg-border'}`} />
                    ))}
                    <span className="text-xs text-muted-foreground ml-2">{strengthLabels[passwordStrength]}</span>
                  </div>
                )}
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm font-normal text-foreground">Confirm Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input type={showPass ? 'text' : 'password'} placeholder="••••••••" value={confirmPass}
                    onChange={e => setConfirmPass(e.target.value)} className="pl-9 bg-secondary/50 border-border text-foreground" required />
                </div>
              </div>
              {error && <ErrorBox msg={error} />}
              <Button type="submit" className="w-full glow-btn gap-2">
                <ArrowRight className="w-4 h-4" /> Continue
              </Button>
            </form>
          )}

          {/* Step 3: Profile */}
          {step === 3 && (
            <form onSubmit={handleProfile} className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-foreground mb-1">Set up your profile</h2>
                <p className="text-muted-foreground text-sm">Tell us about yourself.</p>
              </div>

              {/* Avatar */}
              <div className="flex flex-col items-center gap-2">
                <div className="relative w-20 h-20 rounded-full bg-secondary cursor-pointer group"
                  onClick={() => fileInputRef.current?.click()}>
                  {avatarPreview
                    ? <img src={avatarPreview} alt="Avatar" className="w-full h-full rounded-full object-cover" />
                    : <div className="w-full h-full rounded-full flex items-center justify-center"><Camera className="w-8 h-8 text-muted-foreground" /></div>
                  }
                  <div className="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <Upload className="w-5 h-5 text-white" />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">Upload photo (optional)</p>
                <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="fullName" className="text-sm font-normal text-foreground">Full Name *</Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input id="fullName" placeholder="John Doe" value={fullName}
                    onChange={e => setFullName(e.target.value)} className="pl-9 bg-secondary/50 border-border text-foreground" required />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-sm font-normal text-foreground">Mobile Number *</Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input type="tel" placeholder="10-digit mobile number" value={mobileNumber}
                    onChange={e => setMobileNumber(e.target.value.replace(/\D/g,'').slice(0,10))}
                    className="pl-9 bg-secondary/50 border-border text-foreground" maxLength={10} />
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Your UPI ID: <span className="font-mono text-primary">{mobileNumber.length === 10 ? mobileNumber + '@ypay' : 'xxxxxxxxxx@ypay'}</span>
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="dob" className="text-sm font-normal text-foreground">Date of Birth *</Label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input id="dob" type="date" value={dob} onChange={e => setDob(e.target.value)}
                    className="pl-9 bg-secondary/50 border-border text-foreground" required max={new Date().toISOString().split('T')[0]} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="txnPin" className="text-sm font-normal text-foreground">Transaction PIN *</Label>
                  <div className="relative">
                    <Shield className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input id="txnPin" type="password" placeholder="4 digits" value={pin}
                      onChange={e => { if (/^\d{0,4}$/.test(e.target.value)) setPin(e.target.value); }}
                      className="pl-9 bg-secondary/50 border-border mono-number text-foreground" maxLength={4} required />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="confirmPin" className="text-sm font-normal text-foreground">Confirm PIN *</Label>
                  <Input id="confirmPin" type="password" placeholder="Repeat PIN" value={confirmPin}
                    onChange={e => { if (/^\d{0,4}$/.test(e.target.value)) setConfirmPin(e.target.value); }}
                    className="bg-secondary/50 border-border mono-number text-foreground" maxLength={4} required />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="referralCode" className="text-sm font-normal text-foreground">
                  Referral Code <span className="text-muted-foreground text-xs">(optional)</span>
                </Label>
                <div className="relative">
                  <Gift className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input id="referralCode" placeholder="e.g. JOHN20" value={referralCode}
                    onChange={e => setReferralCode(e.target.value.toUpperCase())}
                    className="pl-9 bg-secondary/50 border-border font-mono tracking-widest text-foreground" maxLength={12} />
                </div>
                <p className="text-[11px] text-muted-foreground">Enter a friend's referral code to get ₹50 bonus!</p>
              </div>

              {error && <ErrorBox msg={error} />}
              <Button type="submit" className="w-full glow-btn gap-2" disabled={loading || uploadingAvatar}>
                {loading || uploadingAvatar ? 'Creating account…' : <><CheckCircle className="w-4 h-4" /> Create Account</>}
              </Button>
            </form>
          )}
        </div>

        <p className="text-center text-sm text-muted-foreground mt-6">
          Already have an account?{' '}
          <Link to="/login" className="text-primary hover:underline font-medium">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
