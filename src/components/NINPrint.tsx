import React, { useState } from 'react';
import {
  Wallet,
  Fingerprint,
  FileText,
  Lock,
  AlertCircle,
  Clock,
  Download,
  CreditCard,
  ChevronLeft,
} from 'lucide-react';
import PinInput from './PinInput';
import { api } from '../services/api';
import { useUser } from '../context/UserContext';

interface NINPrintProps {
  onBack: () => void;
}

export default function NINPrint({ onBack }: NINPrintProps) {
  const { user, refreshUser } = useUser();
  const [step, setStep] = useState<'form' | 'pin' | 'success'>('form');

  const [ninNumber, setNinNumber] = useState('');
  const [slipType, setSlipType] = useState<'standard' | 'premium'>('standard');

  const [transactionPin, setTransactionPin] = useState(['', '', '', '']);
  const [isProcessing, setIsProcessing] = useState(false);

  const pricing: Record<'standard' | 'premium', number> = {
    standard: 500,
    premium: 1000,
  };

  const handleProcessPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (ninNumber.length !== 11) return;
    setStep('pin');
  };

  const handlePinSubmit = async (pinParam?: string | React.MouseEvent) => {
    const finalPin = typeof pinParam === 'string' ? pinParam : transactionPin.join('');
    if (!finalPin || finalPin.length !== 4) return;
    setIsProcessing(true);

    try {
      await api.addTransaction({
        type: 'General',
        amount: pricing[slipType],
        status: 'Success',
        details: `NIN Print (${slipType.toUpperCase()}) for ${ninNumber}`,
        recipient: ninNumber,
        pin: finalPin,
      });

      await api.addRequest({
        service: 'NIN Printing',
        price: pricing[slipType],
        details: `Type: ${slipType.toUpperCase()} | NIN: ${ninNumber}`,
      });

      await refreshUser();
      setStep('success');
    } catch {
      alert('Payment failed. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const currentPrice = pricing[slipType];

  return (
    <div className="min-h-screen bg-[#111415] text-[#e1e3e4] font-sans mesh-gradient pb-12">
      <div className="mobile-shell relative">
        {/* Header */}
        <header className="sticky top-0 z-30 safe-top pt-4 pb-3.5 bg-[#111415]/85 backdrop-blur-xl border-b border-white/5 -mx-4 px-4 flex items-center gap-3 mb-5">
          <button
            onClick={() => {
              if (step === 'success') {
                setStep('form');
                setNinNumber('');
              } else if (step === 'pin') setStep('form');
              else onBack();
            }}
            className="w-9 h-9 glass-panel flex items-center justify-center hover:bg-white/10 active:scale-95"
          >
            <ChevronLeft size={20} />
          </button>
          <h1 className="text-base font-black tracking-tight">Print NIN Slip</h1>
        </header>

        {/* STEP 1 */}
        {step === 'form' && (
          <div className="space-y-5 animate-in fade-in slide-in-from-right-4 duration-300">
            <div className="glass-panel p-4 flex items-center justify-between border-[#66df75]/15">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#66df75]/15 flex items-center justify-center text-[#66df75]">
                  <Wallet size={20} />
                </div>
                <div>
                  <p className="text-[10px] font-black text-[#e1e3e4]/50 uppercase tracking-widest">Available Balance</p>
                  <p className="text-sm font-black text-white tabular-nums">
                    ₦{(user?.balance || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={handleProcessPayment} className="glass-panel p-4 sm:p-5 space-y-5">
              <div>
                <label className="block text-[10px] font-black text-[#66df75] uppercase tracking-[0.18em] mb-2.5">
                  Select Slip Format
                </label>
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setSlipType('standard')}
                    className={`w-full p-3.5 rounded-xl border text-left transition-all flex gap-3 items-center ${
                      slipType === 'standard'
                        ? 'border-[#66df75] bg-[#66df75]/10'
                        : 'border-white/10 bg-white/5 hover:border-white/20'
                    }`}
                  >
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${slipType === 'standard' ? 'bg-[#66df75]/20 text-[#66df75]' : 'bg-white/5 text-[#e1e3e4]/60'}`}>
                      <FileText size={20} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-white text-sm">Standard Slip PDF</h3>
                      <p className="text-xs text-[#e1e3e4]/55 mt-0.5">Regular NIMC paper format.</p>
                    </div>
                    <span className="font-black text-[#66df75] text-sm shrink-0">₦{pricing.standard}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSlipType('premium')}
                    className={`w-full p-3.5 rounded-xl border text-left transition-all flex gap-3 items-center ${
                      slipType === 'premium'
                        ? 'border-[#66df75] bg-[#66df75]/10'
                        : 'border-white/10 bg-white/5 hover:border-white/20'
                    }`}
                  >
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${slipType === 'premium' ? 'bg-[#66df75]/20 text-[#66df75]' : 'bg-white/5 text-[#e1e3e4]/60'}`}>
                      <CreditCard size={20} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-white text-sm">Premium ID Card PDF</h3>
                      <p className="text-xs text-[#e1e3e4]/55 mt-0.5">Colored, cropped & ready to print.</p>
                    </div>
                    <span className="font-black text-[#66df75] text-sm shrink-0">₦{pricing.premium}</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black text-[#66df75] uppercase tracking-[0.18em] mb-1.5">
                  11-Digit NIN Number
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <Fingerprint size={18} className="text-[#e1e3e4]/40" />
                  </div>
                  <input
                    type="text"
                    placeholder="Enter 11-digit NIN"
                    value={ninNumber}
                    onChange={(e) => setNinNumber(e.target.value.replace(/\D/g, ''))}
                    maxLength={11}
                    required
                    className="w-full pl-10 pr-4 py-3.5 bg-white/5 border border-white/10 rounded-xl text-base text-white font-bold font-mono focus:outline-none focus:ring-2 focus:ring-[#66df75]/50 transition-all tracking-widest"
                  />
                </div>
                {ninNumber.length > 0 && ninNumber.length < 11 && (
                  <p className="text-xs text-red-400 mt-1.5 font-medium">NIN must be exactly 11 digits.</p>
                )}
              </div>

              <div className="glass-card p-3.5 flex gap-3 border-sky-500/20">
                <AlertCircle size={18} className="text-sky-400 shrink-0 mt-0.5" />
                <p className="text-xs text-[#e1e3e4]/75 leading-relaxed">
                  Manual service — processed by our team within <strong className="text-white">10 to 30 minutes</strong>.
                </p>
              </div>

              <button
                type="submit"
                disabled={ninNumber.length !== 11 || !user || currentPrice > user.balance}
                className="w-full btn-primary py-3.5 disabled:opacity-40 text-xs font-black uppercase tracking-widest"
              >
                {!user || currentPrice > user.balance ? 'Insufficient Funds' : `Pay ₦${currentPrice.toLocaleString()}`}
              </button>
            </form>
          </div>
        )}

        {/* STEP 2 */}
        {step === 'pin' && (
          <div className="glass-panel p-6 flex flex-col items-center animate-in slide-in-from-bottom-8 duration-300">
            <div className="w-14 h-14 bg-[#66df75]/15 text-[#66df75] rounded-2xl flex items-center justify-center mb-5">
              <Lock size={26} />
            </div>
            <h2 className="text-lg font-black text-white mb-1.5">Confirm Payment</h2>
            <p className="text-xs text-[#e1e3e4]/60 text-center mb-6">
              Paying <strong className="text-white">₦{currentPrice.toLocaleString()}</strong> for NIN <strong className="text-white">{ninNumber}</strong>.
            </p>

            <PinInput
              pin={transactionPin}
              setPin={setTransactionPin}
              onComplete={handlePinSubmit}
              disabled={isProcessing}
            />

            <button
              onClick={handlePinSubmit}
              disabled={isProcessing || transactionPin.join('').length !== 4}
              className="w-full btn-primary py-3.5 mt-4 disabled:opacity-40 text-xs font-black uppercase tracking-widest"
            >
              {isProcessing ? 'Processing...' : 'Confirm & Pay'}
            </button>
          </div>
        )}

        {/* STEP 3 */}
        {step === 'success' && (
          <div className="glass-panel p-6 flex flex-col items-center text-center animate-in zoom-in-95 duration-500">
            <div className="w-16 h-16 bg-amber-500/15 text-amber-400 rounded-2xl flex items-center justify-center mb-4">
              <Clock size={30} />
            </div>
            <h2 className="text-xl font-black text-white mb-1">Request Submitted!</h2>
            <p className="text-xs text-[#e1e3e4]/60 mb-6 max-w-[270px]">
              Payment of <strong className="text-white">₦{currentPrice.toLocaleString()}</strong> received. Your NIN slip is being processed.
            </p>

            <div className="w-full glass-card p-4 mb-5 text-left space-y-3 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-[#e1e3e4]/50">Service</span>
                <span className="font-bold text-white">{slipType === 'standard' ? 'Standard Slip' : 'Premium ID Card'}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[#e1e3e4]/50">NIN Number</span>
                <span className="font-bold font-mono text-white tracking-wider">{ninNumber}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[#e1e3e4]/50">Status</span>
                <span className="font-bold text-amber-400 flex items-center gap-1">
                  <Clock size={12} /> Processing
                </span>
              </div>
            </div>

            <div className="w-full glass-card p-4 mb-5 flex flex-col items-center text-center border-[#66df75]/20">
              <Download size={20} className="text-[#66df75] mb-1.5" />
              <p className="text-xs text-[#e1e3e4]/75">
                You'll be notified once your PDF is ready in <strong className="text-white">Transaction History</strong>.
              </p>
            </div>

            <button
              onClick={() => {
                setStep('form');
                setNinNumber('');
                setTransactionPin(['', '', '', '']);
                onBack();
              }}
              className="w-full btn-primary py-3.5 text-xs font-black uppercase tracking-widest"
            >
              Return to Dashboard
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
