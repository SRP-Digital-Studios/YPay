import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppLayout from '@/components/layouts/AppLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import { useWallet } from '@/contexts/WalletContext';
import { formatCurrency } from '@/lib/mockData';
import { SuccessScreen } from './SendMoneyPage';
import { toast } from 'sonner';
import { ArrowLeft, CreditCard, AlertCircle, CheckCircle, Wifi, Lock } from 'lucide-react';

function CardPreview({ cardNumber, holderName, expiry }: { cardNumber: string; holderName: string; expiry: string }) {
  const display = cardNumber.replace(/\s/g, '').padEnd(16, '•');
  const groups = [display.slice(0, 4), display.slice(4, 8), display.slice(8, 12), display.slice(12, 16)];
  return (
    <div className="payment-card w-full rounded-2xl p-5 relative overflow-hidden select-none mb-6">
      {/* Background circles */}
      <div className="absolute top-0 right-0 w-40 h-40 rounded-full bg-white/5 -translate-y-1/2 translate-x-1/4 pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-28 h-28 rounded-full bg-white/5 translate-y-1/2 -translate-x-1/4 pointer-events-none" />

      {/* Top row */}
      <div className="flex items-center justify-between mb-6 relative z-10">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-primary/80 flex items-center justify-center">
            <CreditCard className="w-4 h-4 text-white" />
          </div>
          <span className="text-white font-bold text-sm tracking-wide">YourPay</span>
        </div>
        <Wifi className="w-5 h-5 text-white/60 rotate-90" />
      </div>

      {/* Card number */}
      <div className="flex items-center gap-3 mb-5 relative z-10">
        {groups.map((g, i) => (
          <span key={i} className="text-white font-mono text-base tracking-widest">{g}</span>
        ))}
      </div>

      {/* Bottom row */}
      <div className="flex items-end justify-between relative z-10">
        <div>
          <p className="text-white/50 text-[10px] uppercase tracking-wider mb-0.5">Card Holder</p>
          <p className="text-white font-semibold text-sm tracking-wide uppercase truncate max-w-[160px]">
            {holderName || 'FULL NAME'}
          </p>
        </div>
        <div className="text-right">
          <p className="text-white/50 text-[10px] uppercase tracking-wider mb-0.5">Expires</p>
          <p className="text-white font-semibold text-sm mono-number">{expiry || 'MM/YY'}</p>
        </div>
      </div>
    </div>
  );
}

export default function CardPaymentPage() {
  const { user } = useAuth();
  const { getBalance } = useWallet();
  const navigate = useNavigate();

  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [holderName, setHolderName] = useState('');
  const [amount, setAmount] = useState('');
  const [step, setStep] = useState<'enter' | 'confirm' | 'success'>('enter');
  const [error, setError] = useState('');

  if (!user) return null;
  const balance = getBalance('main');

  function formatCardInput(val: string) {
    const digits = val.replace(/\D/g, '').slice(0, 16);
    return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
  }

  function formatExpiryInput(val: string) {
    const digits = val.replace(/\D/g, '').slice(0, 4);
    if (digits.length >= 2) return digits.slice(0, 2) + '/' + digits.slice(2);
    return digits;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (cardNumber.replace(/\s/g, '').length !== 16) { setError('Enter a valid 16-digit card number.'); return; }
    if (!expiry.match(/^\d{2}\/\d{2}$/)) { setError('Enter expiry as MM/YY.'); return; }
    if (cvv.length !== 3) { setError('Enter a valid 3-digit CVV.'); return; }
    if (!holderName.trim()) { setError('Enter cardholder name.'); return; }
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) { setError('Enter a valid amount.'); return; }
    if (amt > balance) { setError('Insufficient balance.'); return; }
    setStep('confirm');
  }

  return (
    <AppLayout>
      <div className="max-w-md mx-auto">
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <button
            onClick={() => step === 'enter' ? navigate('/dashboard') : setStep('enter')}
            className="p-2 rounded-xl hover:bg-secondary transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-foreground" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-foreground">Pay by Card</h1>
            <p className="text-muted-foreground text-sm">YourPay virtual card payments</p>
          </div>
        </div>

        {step === 'enter' && (
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Live Card Preview */}
            <CardPreview cardNumber={cardNumber} holderName={holderName} expiry={expiry} />

            {/* Card Details Section */}
            <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
              <div className="flex items-center gap-2 mb-1">
                <CreditCard className="w-4 h-4 text-primary" />
                <h2 className="font-semibold text-sm text-foreground">Card Details</h2>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cardNum" className="text-sm font-normal text-foreground">Card Number</Label>
                <Input
                  id="cardNum"
                  placeholder="0000 0000 0000 0000"
                  value={cardNumber}
                  onChange={e => setCardNumber(formatCardInput(e.target.value))}
                  className="bg-secondary border-border text-foreground mono-number text-base placeholder:text-muted-foreground"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="expiry" className="text-sm font-normal text-foreground">Expiry (MM/YY)</Label>
                  <Input
                    id="expiry"
                    placeholder="09/28"
                    value={expiry}
                    onChange={e => setExpiry(formatExpiryInput(e.target.value))}
                    className="bg-secondary border-border text-foreground mono-number placeholder:text-muted-foreground"
                    required
                    maxLength={5}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cvv" className="text-sm font-normal text-foreground">CVV</Label>
                  <div className="relative">
                    <Input
                      id="cvv"
                      type="password"
                      placeholder="•••"
                      value={cvv}
                      onChange={e => { if (/^\d{0,3}$/.test(e.target.value)) setCvv(e.target.value); }}
                      className="bg-secondary border-border text-foreground mono-number pr-9 placeholder:text-muted-foreground"
                      required
                      maxLength={3}
                    />
                    <Lock className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="holder" className="text-sm font-normal text-foreground">Card Holder Name</Label>
                <Input
                  id="holder"
                  placeholder="JOHN DOE"
                  value={holderName}
                  onChange={e => setHolderName(e.target.value.toUpperCase())}
                  className="bg-secondary border-border text-foreground placeholder:text-muted-foreground"
                  required
                />
              </div>
            </div>

            {/* Amount */}
            <div className="space-y-1.5">
              <Label htmlFor="amt" className="text-sm font-normal text-foreground">Amount (₹)</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground font-semibold pointer-events-none">₹</span>
                <Input
                  id="amt"
                  type="number"
                  placeholder="0.00"
                  value={amount}
                  onChange={e => setAmount(e.target.value)}
                  className="pl-8 bg-secondary border-border text-foreground text-lg mono-number font-bold placeholder:text-muted-foreground"
                  min="1"
                  required
                />
              </div>
              <p className="text-xs text-muted-foreground">Available balance: {formatCurrency(balance)}</p>
            </div>

            {/* Info banner */}
            <div className="flex items-start gap-2.5 p-3 rounded-xl border border-primary/25 bg-primary/5">
              <AlertCircle className="w-4 h-4 text-primary shrink-0 mt-0.5" />
              <p className="text-xs text-foreground leading-relaxed">
                The card owner will receive a payment request notification and must approve this transaction.
              </p>
            </div>

            {error && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-sm">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button type="submit" className="w-full bg-primary text-primary-foreground font-semibold h-11 glow-btn">
              Continue
            </Button>
          </form>
        )}

        {step === 'confirm' && (
          <div className="space-y-5">
            <CardPreview cardNumber={cardNumber} holderName={holderName} expiry={expiry} />
            <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
              <h2 className="font-semibold text-foreground flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-accent" /> Review Payment
              </h2>
              {[
                { label: 'Card Number', value: cardNumber },
                { label: 'Card Holder', value: holderName },
                { label: 'Expiry', value: expiry },
                { label: 'Amount', value: formatCurrency(parseFloat(amount)) },
              ].map(({ label, value }) => (
                <div key={label} className="flex justify-between text-sm border-t border-border pt-3 first:border-0 first:pt-0">
                  <span className="text-muted-foreground">{label}</span>
                  <span className="font-semibold mono-number text-foreground">{value}</span>
                </div>
              ))}
            </div>
            <div className="flex items-start gap-2.5 p-3 rounded-xl border border-warning/30 bg-warning/5">
              <AlertCircle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
              <p className="text-xs text-foreground">
                The card holder will be notified and must approve this ₹{parseFloat(amount).toLocaleString('en-IN')} charge.
              </p>
            </div>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1 border-border text-foreground h-11" onClick={() => setStep('enter')}>
                Edit
              </Button>
              <Button
                className="flex-1 bg-primary text-primary-foreground font-semibold h-11 glow-btn"
                onClick={() => {
                  toast.success('Payment request sent! Waiting for card holder approval.');
                  setStep('success');
                }}
              >
                Send Request
              </Button>
            </div>
          </div>
        )}

        {step === 'success' && (
          <SuccessScreen amount={parseFloat(amount)} name={holderName} txnId={''} onDone={() => navigate('/dashboard')} />
        )}
      </div>
    </AppLayout>
  );
}
