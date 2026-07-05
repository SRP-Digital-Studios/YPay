import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import AppLayout from '@/components/layouts/AppLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import { useWallet } from '@/contexts/WalletContext';
import { supabase } from '@/db/supabase';
import QRScanner from '@/components/QRScanner';
import { formatCurrency } from '@/lib/mockData';
import type { Transaction } from '@/lib/mockData';
import { toast } from 'sonner';
import {
  Search, Send, QrCode, ArrowLeft, Camera,
  CheckCircle, User, Loader2, ClipboardPaste, X
} from 'lucide-react';

// ─── PIN Keypad ───────────────────────────────────────────────────────────────
export function PinKeypad({ onComplete, title, subtitle, onBack }: {
  onComplete: (pin: string) => void;
  title?: string;
  subtitle?: string;
  onBack?: () => void;
}) {
  const [pin, setPin] = useState('');
  const [shake, setShake] = useState(false);
  const MAX = 4;

  const handleKey = useCallback((k: string) => {
    if (k === 'del') { setPin(p => p.slice(0,-1)); return; }
    if (pin.length >= MAX) return;
    const next = pin + k;
    setPin(next);
    if (next.length === MAX) setTimeout(() => { setPin(''); onComplete(next); }, 120);
  }, [pin, onComplete]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key >= '0' && e.key <= '9') { e.preventDefault(); handleKey(e.key); }
      else if (e.key === 'Backspace') { e.preventDefault(); handleKey('del'); }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleKey]);

  return (
    <div className={`flex flex-col items-center gap-6 ${shake ? 'animate-shake' : ''}`}>
      {title && (
        <div className="text-center">
          <h2 className="text-lg font-bold text-foreground">{title}</h2>
          {subtitle && <p className="text-muted-foreground text-sm mt-1">{subtitle}</p>}
        </div>
      )}
      <div className="flex gap-4">
        {Array.from({ length: MAX }).map((_, i) => (
          <div key={i} className={`pin-dot ${i < pin.length ? 'filled' : ''}`} />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-3 w-full max-w-xs">
        {[1,2,3,4,5,6,7,8,9].map(n => (
          <button key={n} onClick={() => handleKey(String(n))}
            className="ripple h-16 rounded-2xl bg-card border border-border text-xl font-bold text-foreground hover:bg-primary/10 hover:text-primary transition-all active:scale-95">
            {n}
          </button>
        ))}
        <div />
        <button onClick={() => handleKey('0')}
          className="ripple h-16 rounded-2xl bg-card border border-border text-xl font-bold text-foreground hover:bg-primary/10 hover:text-primary transition-all active:scale-95">
          0
        </button>
        <button onClick={() => handleKey('del')}
          className="h-16 rounded-2xl bg-card border border-border text-base font-bold text-foreground hover:bg-destructive/10 hover:text-destructive transition-all active:scale-95">
          ⌫
        </button>
      </div>
      {onBack && (
        <button onClick={onBack} className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" /> Back
        </button>
      )}
    </div>
  );
}

// ─── Success Screen ───────────────────────────────────────────────────────────
export function SuccessScreen({ amount, name, txnId, onDone }: {
  amount: number; name: string; txnId: string; onDone: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-5 py-8 text-center">
      <div className="w-20 h-20 rounded-full bg-accent/10 flex items-center justify-center animate-scale-in">
        <CheckCircle className="w-10 h-10 text-accent" />
      </div>
      <div>
        <h2 className="text-2xl font-bold text-foreground">Payment Sent!</h2>
        <p className="text-muted-foreground text-sm mt-1">Your payment was successful</p>
      </div>
      <div className="bg-secondary/50 rounded-2xl p-5 w-full space-y-2">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Amount</span>
          <span className="font-bold text-accent mono-number text-foreground">{formatCurrency(amount)}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">To</span>
          <span className="font-medium text-foreground">{name}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Txn ID</span>
          <span className="font-mono text-xs text-foreground truncate max-w-[180px]">{txnId}</span>
        </div>
      </div>
      <Button className="w-full glow-btn" onClick={onDone}>Done</Button>
    </div>
  );
}

// ─── User Profile Card ────────────────────────────────────────────────────────
interface UserProfile { id: string; fullName: string; upiId: string; profilePic: string; isVerified: boolean; }

// ─── Main Component ───────────────────────────────────────────────────────────
type Step = 'search' | 'amount' | 'summary' | 'pin' | 'success';

const QUICK_AMOUNTS = [100, 200, 500, 1000, 2000, 5000];
const METHODS: { value: Transaction['method']; label: string }[] = [
  { value: 'upi', label: 'UPI' },
  { value: 'wallet', label: 'Wallet' },
  { value: 'qr', label: 'QR' },
];

export default function SendMoneyPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { sendMoney, getBalance, transactions } = useWallet();

  const [step, setStep] = useState<Step>('search');
  const [searchQ, setSearchQ] = useState('');
  const [suggestions, setSuggestions] = useState<UserProfile[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<Transaction['method']>('upi');
  const [note, setNote] = useState('');
  const [showScanner, setShowScanner] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [txnId, setTxnId] = useState('');

  const balance = getBalance('main');

  // Pre-fill from URL params (e.g. QR scan)
  useEffect(() => {
    const upi = searchParams.get('upi');
    const amt = searchParams.get('amount');
    if (upi) {
      setSearchQ(upi);
      lookupByUpi(upi).then(found => {
        if (found) { setSelectedUser(found); if (amt) { setAmount(amt); setStep('amount'); } else setStep('search'); }
      });
    }
  }, []);

  async function lookupByUpi(upiId: string): Promise<UserProfile | null> {
    const { data } = await supabase.from('profiles').select('id,full_name,upi_id,avatar_url')
      .eq('upi_id', upiId).limit(1);
    if (data && data.length > 0) {
      const p = data[0];
      return {
        id: p.id as string, fullName: (p.full_name as string) || '',
        upiId: (p.upi_id as string) || '',
        profilePic: (p.avatar_url as string) || `https://api.dicebear.com/7.x/avataaars/svg?seed=${p.id}`,
        isVerified: true,
      };
    }
    return null;
  }

  const searchUsers = useCallback(async (q: string) => {
    if (q.length < 2) { setSuggestions([]); return; }
    setSearching(true);
    const { data } = await supabase.from('profiles').select('id,full_name,upi_id,avatar_url,wallet_number')
      .neq('id', user!.id)
      .or(`upi_id.ilike.%${q}%,full_name.ilike.%${q}%,wallet_number.ilike.%${q}%`)
      .limit(6);
    setSearching(false);
    if (data) setSuggestions(data.map(d => ({
      id: d.id as string, fullName: (d.full_name as string) || '',
      upiId: (d.upi_id as string) || '',
      profilePic: (d.avatar_url as string) || `https://api.dicebear.com/7.x/avataaars/svg?seed=${d.id}`,
      isVerified: true,
    })));
  }, [user]);

  useEffect(() => {
    const t = setTimeout(() => searchUsers(searchQ), 350);
    return () => clearTimeout(t);
  }, [searchQ, searchUsers]);

  async function handleQRScan(data: string) {
    setShowScanner(false);
    let upiId = data, scannedAmount = '';
    try {
      const url = new URL(data);
      upiId = url.searchParams.get('pa') || url.searchParams.get('upi') || data;
      scannedAmount = url.searchParams.get('am') || url.searchParams.get('amount') || '';
    } catch { /* raw UPI ID */ }
    setSearchQ(upiId);
    const found = await lookupByUpi(upiId);
    if (found) {
      setSelectedUser(found);
      if (scannedAmount) setAmount(scannedAmount);
      setStep('amount');
    } else {
      toast.error(`No YourPay user found for: ${upiId}`);
    }
  }

  async function pasteFromClipboard() {
    try {
      const text = await navigator.clipboard.readText();
      setSearchQ(text.trim());
      if (text.trim().length >= 2) searchUsers(text.trim());
    } catch {
      toast.error('Clipboard access denied. Please paste manually.');
    }
  }

  function selectUser(u: UserProfile) {
    setSelectedUser(u);
    setSearchQ(u.upiId);
    setSuggestions([]);
    setStep('amount');
  }

  function proceedToSummary() {
    const num = parseFloat(amount);
    if (!num || num <= 0) { toast.error('Enter a valid amount.'); return; }
    if (num < 1) { toast.error('Minimum amount is ₹1.'); return; }
    if (num > balance) { toast.error('Insufficient balance.'); return; }
    setStep('summary');
  }

  async function handlePinConfirm(pin: string) {
    if (!selectedUser) return;
    setProcessing(true);
    const res = await sendMoney({
      receiverUpi: selectedUser.upiId,
      receiverName: selectedUser.fullName,
      amount: parseFloat(amount),
      method,
      note,
      pin,
    });
    setProcessing(false);
    if (res.success) {
      setTxnId(res.txnId || '');
      setStep('success');
    } else {
      toast.error(res.error || 'Payment failed.');
      setStep('summary');
    }
  }

  const recentRecipients = Array.from(
    new Map(
      transactions
        .filter(t => t.senderId === user?.id && t.type === 'debit' && t.status === 'success')
        .map(t => [t.receiverId, { id: t.receiverId, fullName: t.receiverName, upiId: t.receiverUpi, profilePic: t.receiverPhoto || `https://api.dicebear.com/7.x/avataaars/svg?seed=${t.receiverId}`, isVerified: true }])
    ).values()
  ).slice(0, 4);

  if (processing) return (
    <AppLayout>
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <Loader2 className="w-12 h-12 text-primary animate-spin" />
        <p className="text-foreground font-medium">Processing payment…</p>
        <p className="text-muted-foreground text-sm">Please wait, do not close this page</p>
      </div>
    </AppLayout>
  );

  if (step === 'success') return (
    <AppLayout>
      <div className="max-w-sm mx-auto pt-8">
        <SuccessScreen amount={parseFloat(amount)} name={selectedUser?.fullName || ''} txnId={txnId}
          onDone={() => navigate('/dashboard')} />
      </div>
    </AppLayout>
  );

  if (showScanner) return (
    <AppLayout>
      <div className="max-w-sm mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <button onClick={() => setShowScanner(false)} className="p-2 rounded-xl hover:bg-secondary text-foreground">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-lg font-bold text-foreground">Scan QR Code</h1>
        </div>
        <QRScanner onScan={handleQRScan} onClose={() => setShowScanner(false)} />
      </div>
    </AppLayout>
  );

  return (
    <AppLayout>
      <div className="max-w-sm mx-auto space-y-5">
        {/* Header */}
        <div className="flex items-center gap-3">
          {step !== 'search' && (
            <button onClick={() => setStep(step === 'amount' ? 'search' : step === 'summary' ? 'amount' : 'search')}
              className="p-2 rounded-xl hover:bg-secondary text-foreground">
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div>
            <h1 className="text-xl font-bold text-foreground">
              {step === 'search' ? 'Send Money' : step === 'amount' ? 'Enter Amount' : step === 'summary' ? 'Review Payment' : 'Enter PIN'}
            </h1>
            <p className="text-muted-foreground text-sm">Balance: <span className="text-foreground font-semibold mono-number">{formatCurrency(balance)}</span></p>
          </div>
        </div>

        {/* STEP: Search */}
        {step === 'search' && (
          <>
            <div className="space-y-2">
              <Label className="text-sm font-normal text-foreground">Send to (UPI ID / Name / Wallet)</Label>
              <div className="relative flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="Search by name or UPI ID..."
                    value={searchQ}
                    onChange={e => { setSearchQ(e.target.value); setSelectedUser(null); }}
                    className="pl-9 pr-9 bg-secondary/50 border-border text-foreground"
                    autoFocus
                  />
                  {searchQ && (
                    <button onClick={() => { setSearchQ(''); setSuggestions([]); setSelectedUser(null); }}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <Button variant="outline" size="icon" onClick={pasteFromClipboard} title="Paste from clipboard"
                  className="shrink-0 border-border text-foreground hover:bg-secondary">
                  <ClipboardPaste className="w-4 h-4" />
                </Button>
                <Button variant="outline" size="icon" onClick={() => setShowScanner(true)} title="Scan QR"
                  className="shrink-0 border-border text-foreground hover:bg-secondary">
                  <Camera className="w-4 h-4" />
                </Button>
              </div>

              {/* Search results */}
              {searching && (
                <div className="flex items-center gap-2 text-muted-foreground text-sm py-2">
                  <Loader2 className="w-4 h-4 animate-spin" /> Searching…
                </div>
              )}
              {!searching && suggestions.length > 0 && (
                <div className="bg-card border border-border rounded-2xl overflow-hidden">
                  {suggestions.map(u => (
                    <button key={u.id} onClick={() => selectUser(u)}
                      className="w-full flex items-center gap-3 p-3 hover:bg-secondary/50 transition-colors text-left border-b border-border last:border-0">
                      <img src={u.profilePic} alt={u.fullName} className="w-10 h-10 rounded-full bg-secondary shrink-0 object-cover" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="font-medium text-sm text-foreground truncate">{u.fullName}</span>
                          {u.isVerified && <CheckCircle className="w-3 h-3 text-accent shrink-0" />}
                        </div>
                        <span className="text-xs text-muted-foreground font-mono truncate">{u.upiId}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
              {!searching && searchQ.length >= 2 && suggestions.length === 0 && (
                <div className="flex items-center gap-2 p-4 bg-card border border-border rounded-2xl">
                  <User className="w-5 h-5 text-muted-foreground shrink-0" />
                  <p className="text-sm text-muted-foreground">No users found. Check the UPI ID.</p>
                </div>
              )}
            </div>

            {/* Recent recipients */}
            {recentRecipients.length > 0 && !searchQ && (
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium mb-2">Recent</p>
                <div className="flex gap-3 overflow-x-auto pb-1">
                  {recentRecipients.map(u => (
                    <button key={u.id} onClick={() => selectUser(u)}
                      className="flex flex-col items-center gap-1.5 min-w-[60px] group">
                      <img src={u.profilePic} alt={u.fullName} className="w-12 h-12 rounded-full border-2 border-border group-hover:border-primary transition-colors bg-secondary object-cover" />
                      <span className="text-[11px] text-muted-foreground truncate max-w-[60px] group-hover:text-foreground">{u.fullName.split(' ')[0]}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* STEP: Amount */}
        {step === 'amount' && selectedUser && (
          <div className="space-y-5">
            {/* Recipient card */}
            <div className="bg-card border border-border rounded-2xl p-4 flex items-center gap-3">
              <img src={selectedUser.profilePic} alt={selectedUser.fullName} className="w-12 h-12 rounded-full bg-secondary shrink-0 object-cover" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1">
                  <span className="font-semibold text-foreground truncate">{selectedUser.fullName}</span>
                  {selectedUser.isVerified && <CheckCircle className="w-3.5 h-3.5 text-accent shrink-0" />}
                </div>
                <span className="text-xs text-muted-foreground font-mono">{selectedUser.upiId}</span>
              </div>
              <button onClick={() => { setSelectedUser(null); setStep('search'); setSuggestions([]); }}
                className="text-muted-foreground hover:text-foreground p-1">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Amount input */}
            <div className="space-y-1">
              <Label className="text-sm font-normal text-foreground">Amount (₹)</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-bold text-lg">₹</span>
                <Input type="number" placeholder="0.00" value={amount} onChange={e => setAmount(e.target.value)}
                  className="pl-8 text-2xl font-bold bg-secondary/50 border-border mono-number text-foreground h-14" min={1} step={0.01} />
              </div>
            </div>

            {/* Quick amounts */}
            <div className="flex flex-wrap gap-2">
              {QUICK_AMOUNTS.map(a => (
                <button key={a} onClick={() => setAmount(String(a))}
                  className={`px-3 py-1.5 rounded-xl text-sm font-medium border transition-all ${String(a) === amount ? 'bg-primary text-primary-foreground border-primary' : 'bg-card border-border text-foreground hover:border-primary/50'}`}>
                  ₹{a.toLocaleString('en-IN')}
                </button>
              ))}
            </div>

            {/* Method */}
            <div className="space-y-1.5">
              <Label className="text-sm font-normal text-foreground">Payment Method</Label>
              <div className="flex gap-2">
                {METHODS.map(m => (
                  <button key={m.value} onClick={() => setMethod(m.value)}
                    className={`flex-1 py-2 rounded-xl text-sm font-medium border transition-all ${method === m.value ? 'bg-primary text-primary-foreground border-primary' : 'bg-card border-border text-foreground hover:border-primary/40'}`}>
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Note */}
            <div className="space-y-1.5">
              <Label className="text-sm font-normal text-foreground">Note (optional)</Label>
              <Input placeholder="What's this for?" value={note} onChange={e => setNote(e.target.value)}
                className="bg-secondary/50 border-border text-foreground" maxLength={100} />
            </div>

            <Button className="w-full glow-btn gap-2" onClick={proceedToSummary}>
              Review Payment <QrCode className="w-4 h-4" />
            </Button>
          </div>
        )}

        {/* STEP: Summary */}
        {step === 'summary' && selectedUser && (
          <div className="space-y-5">
            <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
              <h3 className="font-semibold text-center text-foreground">Payment Summary</h3>
              <div className="flex flex-col items-center gap-2">
                <img src={selectedUser.profilePic} alt={selectedUser.fullName} className="w-16 h-16 rounded-full bg-secondary object-cover" />
                <div className="text-center">
                  <p className="font-semibold text-foreground">{selectedUser.fullName}</p>
                  <p className="text-xs text-muted-foreground font-mono">{selectedUser.upiId}</p>
                </div>
              </div>
              <div className="text-center">
                <p className="text-4xl font-bold text-foreground mono-number">{formatCurrency(parseFloat(amount))}</p>
                <p className="text-sm text-muted-foreground mt-1">via {method.toUpperCase()}</p>
              </div>
              {note && (
                <div className="text-center text-sm bg-secondary/50 rounded-xl px-3 py-2">
                  <span className="text-muted-foreground">Note: </span>
                  <span className="text-foreground">{note}</span>
                </div>
              )}
              <div className="border-t border-border pt-3 flex justify-between text-sm">
                <span className="text-muted-foreground">Remaining balance</span>
                <span className="font-semibold text-foreground mono-number">{formatCurrency(balance - parseFloat(amount))}</span>
              </div>
            </div>
            <Button className="w-full glow-btn gap-2" onClick={() => setStep('pin')}>
              <Send className="w-4 h-4" /> Confirm & Pay
            </Button>
            <Button variant="outline" className="w-full border-border text-foreground" onClick={() => setStep('amount')}>
              Edit Amount
            </Button>
          </div>
        )}

        {/* STEP: PIN */}
        {step === 'pin' && (
          <div className="pt-4">
            <PinKeypad
              title="Enter Transaction PIN"
              subtitle={`Sending ${formatCurrency(parseFloat(amount))} to ${selectedUser?.fullName}`}
              onComplete={handlePinConfirm}
              onBack={() => setStep('summary')}
            />
          </div>
        )}
      </div>
    </AppLayout>
  );
}
