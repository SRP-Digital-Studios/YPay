import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppLayout from '@/components/layouts/AppLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import { useWallet } from '@/contexts/WalletContext';
import QRCodeDataUrl from '@/components/ui/qrcodedataurl';
import { Copy, Download, Share2, ArrowLeft, CheckCircle, CreditCard, Send, QrCode } from 'lucide-react';
import { toast } from 'sonner';

type Tab = 'qr' | 'card';

export default function ReceiveMoneyPage() {
  const { user } = useAuth();
  const { createPaymentRequest } = useWallet();
  const navigate = useNavigate();

  // QR tab state
  const [qrType, setQrType] = useState<'static' | 'dynamic'>('static');
  const [dynamicAmount, setDynamicAmount] = useState('');
  const [copied, setCopied] = useState(false);

  // Card request tab state
  const [tab, setTab] = useState<Tab>('qr');
  const [payerUpi, setPayerUpi] = useState('');
  const [reqAmount, setReqAmount] = useState('');
  const [requesting, setRequesting] = useState(false);

  if (!user) return null;

  // QR data uses standard UPI format so any scanner can parse it
  const staticData = `upi://pay?pa=${user.upiId}&pn=${encodeURIComponent(user.fullName)}&cu=INR`;
  const dynamicData = dynamicAmount
    ? `upi://pay?pa=${user.upiId}&pn=${encodeURIComponent(user.fullName)}&am=${dynamicAmount}&cu=INR`
    : staticData;
  const qrData = qrType === 'static' ? staticData : dynamicData;

  function copyUpi() {
    navigator.clipboard.writeText(user!.upiId);
    setCopied(true);
    toast.success('UPI ID copied!');
    setTimeout(() => setCopied(false), 2000);
  }

  function copyWallet() {
    navigator.clipboard.writeText(user!.walletNumber);
    toast.success('Wallet number copied!');
  }

  function shareQr() {
    if (navigator.share) {
      navigator.share({ title: 'Pay me via YourPay', text: `Pay to ${user!.upiId}` });
    } else {
      toast.info('Sharing requires a mobile browser.');
    }
  }

  async function handleCardRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!payerUpi.trim()) { toast.error('Enter the payer UPI ID.'); return; }
    const amount = parseFloat(reqAmount);
    if (!amount || amount <= 0) { toast.error('Enter a valid amount.'); return; }
    if (payerUpi.trim() === user!.upiId) { toast.error("You can't request from yourself."); return; }
    setRequesting(true);
    try {
      const res = await createPaymentRequest(payerUpi.trim(), amount);
      if (res.success) {
        toast.success('Payment request sent! The payer will see it on their card page.');
        setPayerUpi('');
        setReqAmount('');
      } else {
        toast.error(res.error || 'Failed to send request.');
      }
    } finally {
      setRequesting(false);
    }
  }

  return (
    <AppLayout>
      <div className="max-w-md mx-auto">
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <button onClick={() => navigate('/dashboard')} className="p-2 rounded-xl hover:bg-secondary transition-colors">
            <ArrowLeft className="w-5 h-5 text-foreground" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-foreground">Receive Money</h1>
            <p className="text-muted-foreground text-sm">QR code or card payment request</p>
          </div>
        </div>

        {/* Main tab: QR vs Card Request */}
        <div className="rounded-xl p-1 flex mb-6 border border-border bg-secondary/40">
          {(['qr', 'card'] as Tab[]).map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`flex-1 py-2.5 text-sm font-medium rounded-lg transition-all flex items-center justify-center gap-2 ${
                tab === t
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {t === 'qr' ? <><QrCode className="w-4 h-4" /> QR / UPI</> : <><CreditCard className="w-4 h-4" /> Request via Card</>}
            </button>
          ))}
        </div>

        {tab === 'qr' ? (
          <>
            {/* QR Type Toggle */}
            <div className="rounded-xl p-1 flex mb-5 border border-border bg-secondary/40">
              {(['static', 'dynamic'] as const).map(t => (
                <button key={t} onClick={() => setQrType(t)}
                  className={`flex-1 py-2 text-sm font-medium rounded-lg capitalize transition-all ${qrType === t ? 'bg-secondary text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                >
                  {t === 'static' ? 'Static QR' : 'Dynamic QR'}
                </button>
              ))}
            </div>

            {qrType === 'dynamic' && (
              <div className="space-y-1.5 mb-5">
                <Label htmlFor="dynAmount" className="text-sm font-normal">Amount to Request (₹)</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-semibold">₹</span>
                  <Input id="dynAmount" type="number" placeholder="Enter amount" value={dynamicAmount}
                    onChange={e => setDynamicAmount(e.target.value)}
                    className="pl-7 bg-secondary/50 border-border text-base mono-number" />
                </div>
              </div>
            )}

            {/* QR Code */}
            <div className="rounded-2xl border border-border bg-card p-6 border border-border/50 text-center mb-4">
              <div className="inline-flex p-3 bg-white rounded-2xl mb-4">
                <QRCodeDataUrl text={qrData} width={180} />
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-center gap-1.5">
                  <p className="font-semibold text-sm">{user.fullName}</p>
                  {user.isVerified && <CheckCircle className="w-3.5 h-3.5 text-accent" />}
                </div>
                <p className="text-primary text-xs font-mono">{user.upiId}</p>
                {qrType === 'dynamic' && dynamicAmount && (
                  <p className="text-lg font-bold mono-number text-accent">₹{parseFloat(dynamicAmount).toLocaleString('en-IN')}</p>
                )}
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-3 mb-5">
              <Button variant="outline" className="flex-1 gap-2 border-border" onClick={shareQr}>
                <Share2 className="w-4 h-4" /> Share
              </Button>
              <Button className="flex-1 gap-2 glow-btn" onClick={() => toast.info('Download requires browser save-to-file support.')}>
                <Download className="w-4 h-4" /> Download
              </Button>
            </div>

            {/* UPI & Wallet info */}
            <div className="space-y-3">
              {[
                { label: 'UPI ID', value: user.upiId, onCopy: copyUpi },
                { label: 'Wallet Number', value: user.walletNumber, onCopy: copyWallet },
              ].map(({ label, value, onCopy }) => (
                <div key={label} className="rounded-2xl border border-border bg-card rounded-xl p-4 border border-border/50 flex items-center justify-between">
                  <div className="min-w-0">
                    <div className="text-xs text-muted-foreground">{label}</div>
                    <div className="text-sm font-medium mono-number mt-0.5 truncate">{value}</div>
                  </div>
                  <button onClick={onCopy} className="p-2 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors ml-3 shrink-0">
                    {copied && label === 'UPI ID' ? <CheckCircle className="w-4 h-4 text-accent" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              ))}
            </div>
          </>
        ) : (
          /* Card Payment Request Tab */
          <div className="space-y-5">
            <div className="rounded-2xl border border-border bg-card p-5 border border-primary/20 bg-primary/5">
              <div className="flex items-start gap-3">
                <CreditCard className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-foreground">How it works</p>
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                    Enter the payer's YourPay UPI ID and the amount you want. They'll see a payment request on their Virtual Card page and can approve or reject it.
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={handleCardRequest} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="payerUpi" className="text-sm font-normal">Payer's UPI ID</Label>
                <Input
                  id="payerUpi"
                  placeholder="username@ypay"
                  value={payerUpi}
                  onChange={e => setPayerUpi(e.target.value)}
                  className="bg-secondary/50 border-border"
                  required
                />
                <p className="text-xs text-muted-foreground">The person whose card will be charged</p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reqAmount" className="text-sm font-normal">Amount (₹)</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-semibold">₹</span>
                  <Input
                    id="reqAmount"
                    type="number"
                    min="1"
                    step="0.01"
                    placeholder="0.00"
                    value={reqAmount}
                    onChange={e => setReqAmount(e.target.value)}
                    className="pl-7 bg-secondary/50 border-border mono-number text-base"
                    required
                  />
                </div>
              </div>

              {/* Preview */}
              {payerUpi && reqAmount && parseFloat(reqAmount) > 0 && (
                <div className="rounded-2xl border border-border bg-card rounded-xl p-4 border border-border/50 space-y-2">
                  <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Request Preview</p>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">From</span>
                    <span className="text-sm font-mono text-foreground">{payerUpi}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Amount</span>
                    <span className="text-base font-bold mono-number text-accent">₹{parseFloat(reqAmount).toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">To (you)</span>
                    <span className="text-sm font-mono text-primary">{user.upiId}</span>
                  </div>
                </div>
              )}

              <Button type="submit" className="w-full glow-btn gap-2" disabled={requesting}>
                <Send className="w-4 h-4" />
                {requesting ? 'Sending Request…' : 'Send Payment Request'}
              </Button>
            </form>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
