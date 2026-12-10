import React, { useState } from 'react';
import {
  Wallet,
  Send,
  User,
  Lock,
  AlertCircle,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import PinInput from './PinInput';
import { api } from '../services/api';
import { useUser } from '../context/UserContext';

interface WalletTransferProps {
  onBack: () => void;
}

export default function WalletTransfer({ onBack }: WalletTransferProps) {
  const { user, refreshUser } = useUser();
  const [step, setStep] = useState<'form' | 'verify' | 'pin' | 'success'>('form');

  const [recipientIdentifier, setRecipientIdentifier] = useState('');
  const [amount, setAmount] = useState('');
  const [narration, setNarration] = useState('');

  const [isVerifying, setIsVerifying] = useState(false);
  const [recipientName, setRecipientName] = useState('');

  const [transactionPin, setTransactionPin] = useState(['', '', '', '']);
  const [isProcessing, setIsProcessing] = useState(false);

  const recentBeneficiaries = [
    { id: 1, name: 'Aisha Bello', identifier: '08031234567', initials: 'AB', color: 'bg-purple-500/15 text-purple-400' },
    { id: 2, name: 'CyberCafe Pro', identifier: 'cyberpro@gmail.com', initials: 'CP', color: 'bg-sky-500/15 text-sky-400' },
    { id: 3, name: 'Sani Musa', identifier: '08129876543', initials: 'SM', color: 'bg-amber-500/15 text-amber-400' },
  ];

  const handleVerifyRecipient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientIdentifier || !amount || Number(amount) < 100) return;
    if (user && Number(amount) > user.balance) {
      alert('Insufficient wallet balance');
      return;
    }

    setIsVerifying(true);
    setTimeout(() => {
      setRecipientName('IBRAHIM MUBARAK OLAWALE');
      setIsVerifying(false);
      setStep('verify');
    }, 1200);
  };

  const handleSelectBeneficiary = (beneficiary: any) => {
    setRecipientIdentifier(beneficiary.identifier);
  };

  const handlePinSubmit = async (pinParam?: string | React.MouseEvent) => {
    const finalPin = typeof pinParam === 'string' ? pinParam : transactionPin.join('');
    if (!finalPin || finalPin.length !== 4) return;
    setIsProcessing(true);

    try {
      await api.addTransaction({
        type: 'Transfer',
        amount: Number(amount),
        status: 'Success',
        details: `Wallet Transfer to ${recipientName}`,
        recipient: recipientIdentifier,
        pin: finalPin,
      });
      await refreshUser();
      setStep('success');
    } catch {
      alert('Transfer failed. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#111415] text-[#e1e3e4] font-sans mesh-gradient pb-12">
      <div className="mobile-shell relative">
        {/* Header */}
        <header className="sticky top-0 z-30 safe-top pt-4 pb-3.5 bg-[#111415]/85 backdrop-blur-xl border-b border-white/5 -mx-4 px-4 flex items-center gap-3 mb-5">
          <button
            onClick={() => {
              if (step === 'success') {
                setStep('form');
                setRecipientIdentifier('');
                setAmount('');
                setNarration('');
              } else if (step === 'pin') setStep('verify');
              else if (step === 'verify') setStep('form');
              else onBack();
            }}
            className="w-9 h-9 glass-panel flex items-center justify-center hover:bg-white/10 active:scale-95"
          >
            <ChevronLeft size={20} />
          </button>
          <h1 className="text-base font-black tracking-tight">Transfer Funds</h1>
        </header>

        {/* STEP 1: ENTER DETAILS */}
        {step === 'form' && (
          <div className="space-y-5 animate-in fade-in slide-in-from-right-4 duration-300">
            {/* Wallet Balance */}
            <div className="glass-panel p-4 flex items-center justify-between border-[#66df75]/15">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#66df75]/15 flex items-center justify-center text-[#66df75]">
                  <Wallet size={20} />
                </div>
                <div>
                  <p className="text-[10px] font-black text-[#e1e3e4]/50 uppercase tracking-widest">Available Balance</p>
                  <p className="text-sm font-black text-white tabular-nums">
                    ₦{(user?.balance || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-black text-[#66df75] bg-[#66df75]/10 px-2.5 py-1 rounded-lg border border-[#66df75]/20">
                Free P2P
              </span>
            </div>

            <form onSubmit={handleVerifyRecipient} className="glass-panel p-4 sm:p-5 space-y-4">
              <div>
                <label className="block text-[10px] font-black text-[#66df75] uppercase tracking-[0.18em] mb-1.5">
                  Send To (Email or Phone Number)
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <User size={17} className="text-[#e1e3e4]/40" />
                  </div>
                  <input
                    type="text"
                    placeholder="e.g. 08012345678 or user@email.com"
                    value={recipientIdentifier}
                    onChange={(e) => setRecipientIdentifier(e.target.value)}
                    required
                    className="w-full pl-10 pr-4 py-3.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white font-bold focus:outline-none focus:ring-2 focus:ring-[#66df75]/50 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black text-[#66df75] uppercase tracking-[0.18em] mb-1.5">
                  Amount (₦)
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <span className="text-[#66df75] font-black text-base">₦</span>
                  </div>
                  <input
                    type="number"
                    placeholder="0.00"
                    min="100"
                    max="12500"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required
                    className="w-full pl-9 pr-4 py-3.5 bg-white/5 border border-white/10 rounded-xl text-lg text-white font-black tabular-nums focus:outline-none focus:ring-2 focus:ring-[#66df75]/50 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black text-[#66df75] uppercase tracking-[0.18em] mb-1.5">
                  Note / Narration (Optional)
                </label>
                <input
                  type="text"
                  placeholder="What is this for?"
                  value={narration}
                  maxLength={50}
                  onChange={(e) => setNarration(e.target.value)}
                  className="w-full px-4 py-3.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#66df75]/50 transition-all"
                />
              </div>

              <button
                type="submit"
                disabled={!recipientIdentifier || !amount || Number(amount) < 100 || isVerifying}
                className="w-full btn-primary py-3.5 disabled:opacity-40 flex justify-center items-center gap-2 text-xs font-black uppercase tracking-widest"
              >
                {isVerifying ? (
                  <>
                    <div className="w-4 h-4 border-2 border-[#111415] border-t-transparent rounded-full animate-spin"></div>
                    <span>Verifying User...</span>
                  </>
                ) : (
                  'Next'
                )}
              </button>
            </form>

            {/* Recent Beneficiaries */}
            <div className="space-y-2.5">
              <h3 className="text-[10px] font-black text-[#66df75] uppercase tracking-[0.18em] px-1">Recent Transfers</h3>
              <div className="glass-panel overflow-hidden divide-y divide-white/5">
                {recentBeneficiaries.map((beneficiary) => (
                  <button
                    key={beneficiary.id}
                    type="button"
                    onClick={() => handleSelectBeneficiary(beneficiary)}
                    className="w-full p-3.5 flex items-center gap-3 hover:bg-white/5 active:bg-white/10 transition-colors text-left group"
                  >
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-xs shrink-0 ${beneficiary.color}`}>
                      {beneficiary.initials}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-bold text-white text-sm truncate">{beneficiary.name}</h4>
                      <p className="text-xs text-[#e1e3e4]/50 truncate">{beneficiary.identifier}</p>
                    </div>
                    <ChevronRight size={16} className="text-[#e1e3e4]/30 group-hover:text-[#66df75] transition-colors shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: VERIFY DETAILS */}
        {step === 'verify' && (
          <div className="space-y-5 animate-in fade-in slide-in-from-right-4 duration-300">
            <div className="glass-panel p-4 flex gap-3 border-amber-500/25 bg-amber-500/5">
              <AlertCircle size={20} className="text-amber-400 shrink-0 mt-0.5" />
              <p className="text-xs text-[#e1e3e4]/80 leading-relaxed font-medium">
                Please confirm the recipient's name. Wallet transfers are instant and <strong className="text-white">cannot be reversed</strong>.
              </p>
            </div>

            <div className="glass-panel p-6 flex flex-col items-center text-center">
              <div className="w-14 h-14 bg-[#66df75]/15 rounded-2xl flex items-center justify-center text-[#66df75] mb-3">
                <User size={28} />
              </div>
              <p className="text-xs text-[#e1e3e4]/50 font-medium mb-1">Sending to</p>
              <h3 className="text-lg font-black text-white mb-0.5">{recipientName}</h3>
              <p className="text-xs font-bold text-[#e1e3e4]/60 tracking-wider mb-5">{recipientIdentifier}</p>

              <div className="w-full pt-4 border-t border-white/10 flex justify-between items-center">
                <p className="text-xs text-[#e1e3e4]/60 font-bold uppercase tracking-wider">Amount to Send</p>
                <p className="text-2xl font-black text-[#66df75] tabular-nums">₦{Number(amount).toLocaleString()}</p>
              </div>
            </div>

            <button
              onClick={() => setStep('pin')}
              className="w-full btn-primary py-3.5 text-xs font-black uppercase tracking-widest"
            >
              Confirm & Continue
            </button>
          </div>
        )}

        {/* STEP 3: PIN VERIFICATION */}
        {step === 'pin' && (
          <div className="glass-panel p-6 flex flex-col items-center animate-in slide-in-from-bottom-8 duration-300">
            <div className="w-14 h-14 bg-[#66df75]/15 text-[#66df75] rounded-2xl flex items-center justify-center mb-5">
              <Lock size={26} />
            </div>
            <h2 className="text-lg font-black text-white mb-1.5">Enter Wallet PIN</h2>
            <p className="text-xs text-[#e1e3e4]/60 text-center mb-6 px-2">
              Authorize transfer of <strong className="text-white">₦{Number(amount).toLocaleString()}</strong> to {recipientName}.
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
              className="w-full btn-primary py-3.5 mt-4 disabled:opacity-40 flex justify-center items-center gap-2 text-xs font-black uppercase tracking-widest"
            >
              {isProcessing ? 'Processing...' : 'Send Money'}
            </button>
          </div>
        )}

        {/* STEP 4: SUCCESS */}
        {step === 'success' && (
          <div className="glass-panel p-6 flex flex-col items-center text-center animate-in zoom-in-95 duration-500">
            <div className="w-16 h-16 bg-[#66df75]/15 text-[#66df75] rounded-2xl flex items-center justify-center mb-4">
              <Send size={28} />
            </div>
            <h2 className="text-xl font-black text-white mb-1">Transfer Successful!</h2>
            <p className="text-xs text-[#e1e3e4]/60 mb-6 max-w-[260px]">
              You have successfully sent funds to <strong className="text-white">{recipientName}</strong>.
            </p>

            <div className="w-full glass-card p-4 mb-6 text-left space-y-3">
              <div className="flex justify-between items-center text-xs">
                <span className="text-[#e1e3e4]/50 font-semibold">Amount Sent</span>
                <span className="font-black text-[#66df75] text-base tabular-nums">₦{Number(amount).toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-start text-xs">
                <span className="text-[#e1e3e4]/50 font-semibold">Recipient</span>
                <div className="text-right">
                  <span className="font-bold text-white block">{recipientName}</span>
                  <span className="text-[11px] text-[#e1e3e4]/50">{recipientIdentifier}</span>
                </div>
              </div>
              {narration && (
                <div className="flex justify-between items-start text-xs">
                  <span className="text-[#e1e3e4]/50 font-semibold">Note</span>
                  <span className="font-medium text-white text-right max-w-[60%] italic">"{narration}"</span>
                </div>
              )}
              <div className="pt-3 border-t border-white/10 flex justify-between items-center text-xs">
                <span className="text-[#e1e3e4]/50 font-semibold">Fee</span>
                <span className="font-bold text-white">₦0.00 (Free)</span>
              </div>
            </div>

            <button
              onClick={() => {
                setStep('form');
                setRecipientIdentifier('');
                setAmount('');
                setNarration('');
                setTransactionPin(['', '', '', '']);
                onBack();
              }}
              className="w-full btn-primary py-3.5 text-xs font-black uppercase tracking-widest"
            >
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
