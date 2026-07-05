import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import AppLayout from '@/components/layouts/AppLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import { useWallet } from '@/contexts/WalletContext';
import { supabase } from '@/db/supabase';
import QRScanner from '@/components/QRScanner';
import { PinKeypad, SuccessScreen } from '@/pages/SendMoneyPage';
import { formatCurrency } from '@/lib/mockData';
import { toast } from 'sonner';
import {
  ArrowLeft, QrCode, CheckCircle, User, Loader2, X
} from 'lucide-react';

type Step = 'scan' | 'amount' | 'summary' | 'pin' | 'success';

interface Recipient { id: string; fullName: string; upiId: string; profilePic: string; }

function AmountKeypad({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const tap = useCallback((k: string) => {
    if (k === 'del') { onChange(value.slice(0,-1) || ''); return; }
    if (k === '.' && value.includes('.')) return;
    if (value.split('.')[0].length >= 7 && k !== '.') return;
    const after = value.split('.')[1];
    if (after !== undefined && after.length >= 2) return;
    onChange(value + k);
  }, [value, onChange]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key >= '0' && e.key <= '9') { e.preventDefault(); tap(e.key); }
      else if (e.key === 'Backspace') { e.preventDefault(); tap('del'); }
      else if (e.key === '.') { e.preventDefault(); tap('.'); }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tap]);

  return (
    <div className="grid grid-cols-3 gap-3 w-full max-w-xs mx-auto">
      {['1','2','3','4','5','6','7','8','9','.','0','del'].map(k => (
        <button key={k} onClick={() => tap(k)}
          className={`h-14 rounded-2xl bg-card border border-border text-xl font-semibold text-foreground
            hover:bg-primary/10 hover:border-primary/40 hover:text-primary active:scale-95 transition-all
            ${k === 'del' ? 'text-base text-muted-foreground hover:text-destructive hover:bg-destructive/10 hover:border-destructive/30' : ''}`}>
          {k === 'del' ? '⌫' : k}
        </button>
      ))}
    </div>
  );
}

const QUICK = ['50', '100', '200', '500', '1000'];

export default function ScanPayPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { getBalance, sendMoney } = useWallet();

  const [step, setStep] = useState<Step>('scan');
  const [recipient, setRecipient] = useState<Recipient | null>(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [processing, setProcessing] = useState(false);
  const [txnId, setTxnId] = useState('');
  const [scanning, setScanning] = useState(false);

  const balance = getBalance('main');

  async function handleQRScan(data: string) {
    setScanning(true);
    // Parse both standard UPI (pa=) and YourPay (upi=) QR formats
    let upiId = data, scannedAmount = '';
    try {
      const url = new URL(data);
      upiId = url.searchParams.get('pa') || url.searchParams.get('upi') || data;
      scannedAmount = url.searchParams.get('am') || url.searchParams.get('amount') || '';
    } catch { /* raw UPI ID */ }

    // Look up user in our database
    const { data: profiles } = await supabase
      .from('profiles').select('id,full_name,upi_id,avatar_url')
      .eq('upi_id', upiId).limit(1);

    setScanning(false);

    if (!profiles || profiles.length === 0) {
      toast.error(`No YourPay user found for UPI: ${upiId}`);
      return;
    }

    const p = profiles[0];
    if (p.id === user?.id) { toast.error("You can't pay yourself."); return; }

    setRecipient({
      id: p.id as string,
      fullName: (p.full_name as string) || '',
      upiId: (p.upi_id as string) || '',
      profilePic: (p.avatar_url as string) || `https://api.dicebear.com/7.x/avataaars/svg?seed=${p.id}`,
    });

    if (scannedAmount) setAmount(scannedAmount);
    setStep('amount');
  }

  function proceedToSummary() {
    const num = parseFloat(amount);
    if (!num || num <= 0) { toast.error('Enter a valid amount.'); return; }
    if (num < 1) { toast.error('Minimum is ₹1.'); return; }
    if (num > balance) { toast.error('Insufficient balance.'); return; }
    setStep('summary');
  }

  async function handlePinConfirm(pin: string) {
    if (!recipient) return;
    setProcessing(true);
    const res = await sendMoney({
      receiverUpi: recipient.upiId,
      receiverName: recipient.fullName,
      amount: parseFloat(amount),
      method: 'qr',
      note,
      pin,
    });
    setProcessing(false);
    if (res.success) { setTxnId(res.txnId || ''); setStep('success'); }
    else { toast.error(res.error || 'Payment failed.'); setStep('summary'); }
  }

  if (processing) return (
    <AppLayout>
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <Loader2 className="w-12 h-12 text-primary animate-spin" />
        <p className="text-foreground font-medium">Processing payment…</p>
        <p className="text-muted-foreground text-sm">Please do not close this page</p>
      </div>
    </AppLayout>
  );

  if (step === 'success') return (
    <AppLayout>
      <div className="max-w-sm mx-auto pt-8">
        <SuccessScreen amount={parseFloat(amount)} name={recipient?.fullName || ''} txnId={txnId}
          onDone={() => navigate('/dashboard')} />
      </div>
    </AppLayout>
  );

  return (
    <AppLayout>
      <div className="max-w-sm mx-auto space-y-5">
        {/* Header */}
        <div className="flex items-center gap-3">
          {step !== 'scan'
            ? <button onClick={() => setStep(step === 'amount' ? 'scan' : step === 'summary' ? 'amount' : 'summary')}
                className="p-2 rounded-xl hover:bg-secondary text-foreground">
                <ArrowLeft className="w-5 h-5" />
              </button>
            : <button onClick={() => navigate(-1)} className="p-2 rounded-xl hover:bg-secondary text-foreground">
                <ArrowLeft className="w-5 h-5" />
              </button>
          }
          <div>
            <h1 className="text-xl font-bold text-foreground">
              {step === 'scan' ? 'Scan & Pay' : step === 'amount' ? 'Enter Amount' : step === 'summary' ? 'Review Payment' : 'Enter PIN'}
            </h1>
            {step !== 'scan' && (
              <p className="text-muted-foreground text-sm">Balance: <span className="text-foreground font-semibold mono-number">{formatCurrency(balance)}</span></p>
            )}
          </div>
        </div>

        {/* STEP: Scan */}
        {step === 'scan' && (
          <div className="space-y-4">
            <p className="text-muted-foreground text-sm text-center">Scan a YourPay QR code to pay instantly</p>
            <div className="rounded-2xl overflow-hidden border border-border">
              {scanning
                ? <div className="flex items-center justify-center h-64 gap-3 bg-card">
                    <Loader2 className="w-6 h-6 text-primary animate-spin" />
                    <span className="text-muted-foreground">Looking up user…</span>
                  </div>
                : <QRScanner onScan={handleQRScan} onClose={() => navigate(-1)} />
              }
            </div>
            <div className="flex items-center gap-3">
              <div className="flex-1 h-px bg-border" />
              <span className="text-xs text-muted-foreground">or enter UPI manually</span>
              <div className="flex-1 h-px bg-border" />
            </div>
            <Button variant="outline" className="w-full border-border text-foreground" onClick={() => navigate('/send')}>
              <User className="w-4 h-4 mr-2" /> Send by UPI ID / Name
            </Button>
          </div>
        )}

        {/* STEP: Amount */}
        {step === 'amount' && recipient && (
          <div className="space-y-5">
            {/* Recipient card */}
            <div className="bg-card border border-border rounded-2xl p-4 flex items-center gap-3">
              <img src={recipient.profilePic} alt={recipient.fullName} className="w-12 h-12 rounded-full bg-secondary shrink-0 object-cover" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1">
                  <span className="font-semibold text-foreground truncate">{recipient.fullName}</span>
                  <CheckCircle className="w-3.5 h-3.5 text-accent shrink-0" />
                </div>
                <span className="text-xs text-muted-foreground font-mono">{recipient.upiId}</span>
              </div>
              <button onClick={() => { setRecipient(null); setStep('scan'); }} className="text-muted-foreground hover:text-foreground p-1">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Amount display */}
            <div className="text-center py-4">
              <p className="text-5xl font-bold text-foreground mono-number">
                ₹{amount || '0'}
              </p>
              <p className="text-sm text-muted-foreground mt-1">Balance: {formatCurrency(balance)}</p>
            </div>

            {/* Keypad */}
            <AmountKeypad value={amount} onChange={setAmount} />

            {/* Quick amounts */}
            <div className="flex gap-2 justify-center flex-wrap">
              {QUICK.map(q => (
                <button key={q} onClick={() => setAmount(q)}
                  className={`px-3 py-1.5 rounded-xl text-sm font-medium border transition-all ${q === amount ? 'bg-primary text-primary-foreground border-primary' : 'bg-card border-border text-foreground hover:border-primary/50'}`}>
                  ₹{parseInt(q).toLocaleString('en-IN')}
                </button>
              ))}
            </div>

            {/* Note */}
            <div className="space-y-1.5">
              <Label className="text-sm font-normal text-foreground">Note (optional)</Label>
              <Input placeholder="What's this for?" value={note} onChange={e => setNote(e.target.value)}
                className="bg-secondary/50 border-border text-foreground" maxLength={100} />
            </div>

            <Button className="w-full glow-btn gap-2" onClick={proceedToSummary} disabled={!amount || parseFloat(amount) <= 0}>
              Continue to Review
            </Button>
          </div>
        )}

        {/* STEP: Summary */}
        {step === 'summary' && recipient && (
          <div className="space-y-5">
            <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
              <h3 className="font-semibold text-center text-foreground">Confirm Payment</h3>
              <div className="flex flex-col items-center gap-2">
                <img src={recipient.profilePic} alt={recipient.fullName} className="w-16 h-16 rounded-full bg-secondary object-cover" />
                <p className="font-semibold text-foreground">{recipient.fullName}</p>
                <p className="text-xs text-muted-foreground font-mono">{recipient.upiId}</p>
              </div>
              <div className="text-center">
                <p className="text-4xl font-bold text-foreground mono-number">{formatCurrency(parseFloat(amount))}</p>
                <p className="text-sm text-muted-foreground mt-1">via QR Pay</p>
              </div>
              {note && <div className="text-center text-sm bg-secondary/50 rounded-xl px-3 py-2 text-foreground">Note: {note}</div>}
              <div className="border-t border-border pt-3 flex justify-between text-sm">
                <span className="text-muted-foreground">Remaining balance</span>
                <span className="font-semibold mono-number text-foreground">{formatCurrency(balance - parseFloat(amount))}</span>
              </div>
            </div>
            <Button className="w-full glow-btn gap-2" onClick={() => setStep('pin')}>
              Confirm & Pay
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
              subtitle={`Paying ${formatCurrency(parseFloat(amount))} to ${recipient?.fullName}`}
              onComplete={handlePinConfirm}
              onBack={() => setStep('summary')}
            />
          </div>
        )}
      </div>
    </AppLayout>
  );
}
