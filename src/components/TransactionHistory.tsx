import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Filter,
  Download,
  Share2,
  Smartphone,
  Wifi,
  GraduationCap,
  Landmark,
  X,
  CheckCircle2,
  XCircle,
  Clock,
  ChevronLeft,
  Tv,
  Lightbulb,
  FileText,
  BookOpen,
  Wallet,
  Send,
  Search,
  ArrowUpRight,
  ArrowDownLeft,
  ShieldCheck,
  Zap,
  MoreVertical
} from 'lucide-react';
import { api } from '../services/api';
import { Transaction } from '../types';
import { useUser } from '../context/UserContext';
import TransactionTable from './TransactionTable';
import ServiceIcon from './ServiceIcon';
import { shareReceiptAsImage, downloadReceiptImage } from '../services/receiptShare';

interface TransactionHistoryProps {
  onBack: () => void;
}

const cleanErrorMessage = (details: string): string => {
  if (!details) return 'Unknown error occurred';

  if (details.includes('<html') || details.includes('<!DOCTYPE') || details.includes('<body') || details.includes('<div')) {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(details, 'text/html');
      
      const h1 = doc.querySelector('h1')?.textContent?.trim();
      const h2 = doc.querySelector('h2')?.textContent?.trim();
      const p = doc.querySelector('p')?.textContent?.trim();
      const title = doc.title?.trim();

      let error = '';
      if (h1 && h2) {
        error = `${h1}: ${h2}`;
      } else if (h1) {
        error = h1;
      } else if (h2) {
        error = h2;
      } else if (title) {
        error = title;
      } else if (p) {
        error = p;
      } else {
        error = doc.body?.textContent?.trim() || 'Internal Server Error';
      }

      error = error.replace(/\s+/g, ' ').trim();
      if (error.length > 150) {
        error = error.substring(0, 150) + '...';
      }
      return error || 'Internal Server Error';
    } catch (e) {
      return 'Method Not Allowed (405)';
    }
  }

  if (details.includes('Last API log:')) {
    const parts = details.split('Last API log:');
    if (parts.length > 1) {
      const logPart = parts[1].split('. REFUNDED')[0].trim();
      if (logPart.length > 0) return logPart;
    }
  }

  return details;
};

export default function TransactionHistory({ onBack }: TransactionHistoryProps) {
  const { user } = useUser();
  const [activeTab, setActiveTab] = useState('all'); // 'all', 'in', 'out'
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showFilterDropdown, setShowFilterDropdown] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [receiptBusy, setReceiptBusy] = useState<'save' | 'share' | null>(null);
  const [receiptFeedback, setReceiptFeedback] = useState<string | null>(null);

  const handleSaveReceipt = async (tx: Transaction) => {
    if (receiptBusy) return;
    setReceiptBusy('save');
    setReceiptFeedback(null);
    const res = await downloadReceiptImage(tx);
    setReceiptBusy(null);
    if (res.message) {
      setReceiptFeedback(res.message);
      window.setTimeout(() => setReceiptFeedback(null), 2600);
    }
  };

  const handleShareReceipt = async (tx: Transaction) => {
    if (receiptBusy) return;
    setReceiptBusy('share');
    setReceiptFeedback(null);
    const res = await shareReceiptAsImage(tx);
    setReceiptBusy(null);
    if (res.message) {
      setReceiptFeedback(res.message);
      window.setTimeout(() => setReceiptFeedback(null), 2600);
    }
  };

  useEffect(() => {
    const fetchTransactions = async () => {
      try {
        const txs = await api.getTransactions();
        setTransactions(txs);
      } catch (error) {
        console.error('Failed to fetch transactions', error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchTransactions();
  }, []);

  const filteredTransactions = transactions.filter(tx => {
    if (activeTab === 'in' && tx.type !== 'Funding') return false;
    if (activeTab === 'out' && tx.type === 'Funding') return false;
    if (statusFilter !== 'all' && tx.status !== statusFilter) return false;
    return true;
  });

  const getIconForType = (type: string) => {
    switch (type) {
      case 'Airtime': return Smartphone;
      case 'Data': return Wifi;
      case 'Transfer': return Send;
      case 'Electricity': return Lightbulb;
      case 'Cable': return Tv;
      case 'Exam': return BookOpen;
      case 'NIN': return FileText;
      case 'Funding': return Wallet;
      default: return Zap;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Success': return 'text-[#66df75]';
      case 'Failed': return 'text-[#ef4444]';
      case 'Pending': return 'text-[#f59e0b]';
      default: return 'text-[#e1e3e4]/40';
    }
  };

  return (
    <div className="min-h-screen bg-[#111415] text-[#e1e3e4] font-sans mesh-gradient">
      <div className="mobile-shell relative pb-24">
        
        {/* Header */}
        <header className="pt-4 pb-3.5 safe-top sticky top-0 z-30 bg-[#111415]/80 backdrop-blur-xl border-b border-white/5 -mx-4 px-4 flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="w-9 h-9 glass-panel flex items-center justify-center hover:bg-white/10 transition-colors"
            >
              <ChevronLeft size={20} />
            </button>
            <h1 className="text-lg font-black tracking-tight">Activity</h1>
          </div>
          <div className="relative">
            <button 
              onClick={() => setShowFilterDropdown(!showFilterDropdown)}
              className={`w-9 h-9 glass-panel flex items-center justify-center transition-colors ${statusFilter !== 'all' ? 'text-[#66df75] border-[#66df75]/30' : ''}`}
            >
              <Filter size={17} />
            </button>
            {showFilterDropdown && (
              <div className="absolute right-0 top-11 w-40 glass-panel border border-white/10 shadow-2xl overflow-hidden z-40">
                {['all', 'Success', 'Pending', 'Failed'].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => { setStatusFilter(s); setShowFilterDropdown(false); }}
                    className={`w-full text-left px-3.5 py-2.5 text-xs font-bold transition-colors ${statusFilter === s ? 'bg-[#66df75]/15 text-[#66df75]' : 'text-[#e1e3e4]/80 hover:bg-white/5'}`}
                  >
                    {s === 'all' ? 'All Statuses' : s}
                  </button>
                ))}
              </div>
            )}
          </div>
        </header>

        {/* Filters */}
        <div className="flex gap-1.5 mb-5 bg-white/5 p-1 rounded-xl border border-white/5">
          {['all', 'in', 'out'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 py-2.5 text-[10px] font-black uppercase tracking-widest rounded-lg transition-all ${activeTab === tab ? 'bg-[#66df75] text-[#111415] shadow-md' : 'text-[#e1e3e4]/50 hover:text-white'}`}
            >
              {tab === 'all' ? 'All' : tab === 'in' ? 'Funding' : 'Payments'}
            </button>
          ))}
        </div>

        {/* Transaction List */}
        <TransactionTable 
          transactions={filteredTransactions} 
          isLoading={isLoading} 
          onRowClick={setSelectedTx} 
        />

        {/* Receipt Modal */}
        {selectedTx && (
          <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center px-3.5 pb-4 sm:pb-6 animate-in fade-in duration-300">
            <div className="absolute inset-0 bg-[#111415]/80 backdrop-blur-md" onClick={() => setSelectedTx(null)}></div>
            
            <div className={`w-full max-w-[420px] glass-panel p-4 sm:p-5 max-h-[90vh] overflow-y-auto relative animate-in slide-in-from-bottom-8 duration-500 ${selectedTx.status === 'Failed' ? 'border-red-500/20' : 'border-emerald-500/20'}`}>
              <div className={`absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent ${selectedTx.status === 'Failed' ? 'via-[#ef4444]' : 'via-[#66df75]'} to-transparent`}></div>
              
              <div className="flex justify-between items-center mb-3.5">
                <div className="flex items-center gap-2">
                  <div className={`w-6 h-6 ${selectedTx.status === 'Failed' ? 'bg-[#ef4444]' : 'bg-[#66df75]'} rounded-md flex items-center justify-center text-[#111415]`}>
                    <ShieldCheck size={14} />
                  </div>
                  <span className="text-[10px] font-black text-white uppercase tracking-[0.2em]">Transaction Receipt</span>
                </div>
                <button onClick={() => setSelectedTx(null)} className="w-7 h-7 rounded-full bg-white/5 flex items-center justify-center text-[#e1e3e4]/40 hover:text-white transition-colors">
                  <X size={15} />
                </button>
              </div>

              <div className="text-center mb-4">
                <div className="flex items-center justify-center mx-auto mb-2.5">
                  <ServiceIcon
                    type={selectedTx.type}
                    details={selectedTx.details}
                    network={selectedTx.network}
                    size="md"
                    className="shadow-lg"
                  />
                </div>
                <p className="text-[10px] font-black text-[#e1e3e4]/50 uppercase tracking-[0.25em] mb-1">Total Amount</p>
                <h2 className="text-3xl font-black text-white tracking-tighter leading-none">₦{selectedTx.amount.toLocaleString()}</h2>
                <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 mt-2.5 text-[10px] font-black uppercase tracking-widest ${getStatusColor(selectedTx.status)}`}>
                  <div className="w-1.5 h-1.5 rounded-full bg-current"></div>
                  {selectedTx.status}
                </div>
              </div>

              <div className="space-y-0.5 mb-4">
                <div className="flex justify-between items-center py-2 border-b border-white/5">
                  <span className="text-[10px] font-black text-[#e1e3e4]/20 uppercase tracking-widest">Service</span>
                  <span className="text-xs font-bold text-white text-right">{selectedTx.type}</span>
                </div>
                {selectedTx.recipient && (
                  <div className="flex justify-between items-center py-2 border-b border-white/5">
                    <span className="text-[10px] font-black text-[#e1e3e4]/20 uppercase tracking-widest">Recipient</span>
                    <span className="text-xs font-bold text-white text-right">{selectedTx.recipient}</span>
                  </div>
                )}
                {selectedTx.network && (
                  <div className="flex justify-between items-center py-2 border-b border-white/5">
                    <span className="text-[10px] font-black text-[#e1e3e4]/20 uppercase tracking-widest">Network</span>
                    <span className="text-xs font-bold text-white text-right uppercase">{selectedTx.network}</span>
                  </div>
                )}
                <div className="flex justify-between items-center py-2 border-b border-white/5">
                  <span className="text-[10px] font-black text-[#e1e3e4]/20 uppercase tracking-widest">Details</span>
                  <span className="text-xs font-bold text-white text-right max-w-[60%]">{selectedTx.details}</span>
                </div>
                {selectedTx.status === 'Failed' && (
                  <div className="flex justify-between items-center py-2 border-b border-white/5 animate-in fade-in duration-300">
                    <span className="text-[10px] font-black text-[#ef4444]/60 uppercase tracking-widest">Failure Reason</span>
                    <span className="text-xs font-bold text-[#ef4444] text-right max-w-[60%]">{cleanErrorMessage(selectedTx.details)}</span>
                  </div>
                )}
                {selectedTx.payment_method && (
                  <div className="flex justify-between items-center py-2 border-b border-white/5">
                    <span className="text-[10px] font-black text-[#e1e3e4]/20 uppercase tracking-widest">Payment Method</span>
                    <span className="text-xs font-bold text-white text-right uppercase">{selectedTx.payment_method}</span>
                  </div>
                )}
                {selectedTx.cashback_earned && selectedTx.cashback_earned > 0 ? (
                  <div className="flex justify-between items-center py-2 border-b border-white/5">
                    <span className="text-[10px] font-black text-[#66df75]/60 uppercase tracking-widest">Cashback Earned</span>
                    <span className="text-xs font-bold text-[#66df75] text-right">₦{selectedTx.cashback_earned.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                  </div>
                ) : null}
                <div className="flex justify-between items-center py-2 border-b border-white/5">
                  <span className="text-[10px] font-black text-[#e1e3e4]/20 uppercase tracking-widest">Date</span>
                  <span className="text-xs font-bold text-white">{selectedTx.date}</span>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="text-[10px] font-black text-[#e1e3e4]/20 uppercase tracking-widest">Reference</span>
                  <span className="text-[10px] font-mono font-bold text-white/60">{selectedTx.id}</span>
                </div>
                {selectedTx.raw_response && selectedTx.raw_response.phone && selectedTx.raw_response.password ? (
                  <div className="mt-3 pt-3 border-t border-white/5 space-y-2">
                    <p className="text-[10px] font-black text-[#66df75] uppercase tracking-widest text-center">Smile E-SIM Credentials</p>
                    <div className="bg-[#66df75]/10 border border-[#66df75]/20 rounded-xl p-2.5 flex flex-col items-center gap-1">
                      <span className="text-[9px] font-black text-[#66df75]/80 uppercase tracking-widest">Smile Number</span>
                      <span className="text-base font-black text-white font-mono tracking-wider select-all">{selectedTx.raw_response.phone}</span>
                      <div className="w-full h-px bg-[#66df75]/20 my-0.5"></div>
                      <span className="text-[9px] font-black text-[#66df75]/80 uppercase tracking-widest">Password</span>
                      <span className="text-xs font-bold text-white font-mono tracking-wider select-all">{selectedTx.raw_response.password}</span>
                    </div>
                  </div>
                ) : null}
              </div>

              {receiptFeedback && (
                <div className="mb-2.5 py-1.5 px-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-center text-[10px] font-black text-[#66df75] uppercase tracking-wider animate-in fade-in duration-200">
                  ✓ {receiptFeedback}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <button 
                  onClick={() => handleSaveReceipt(selectedTx)}
                  disabled={receiptBusy !== null}
                  className="btn-primary py-3 flex items-center justify-center gap-2 text-[10px] uppercase tracking-widest font-black disabled:opacity-60 cursor-pointer"
                >
                  <Download size={15} /> {receiptBusy === 'save' ? 'Saving...' : 'Save Image'}
                </button>
                <button 
                  onClick={() => handleShareReceipt(selectedTx)}
                  disabled={receiptBusy !== null}
                  className="glass-panel py-3 flex items-center justify-center gap-2 text-[10px] uppercase tracking-widest font-black hover:bg-white/10 transition-all border-white/10 disabled:opacity-60 cursor-pointer"
                >
                  <Share2 size={15} /> {receiptBusy === 'share' ? 'Sharing...' : 'Share Image'}
                </button>
              </div>

              <p className="text-center mt-3.5 text-[8px] font-black text-[#e1e3e4]/10 uppercase tracking-[0.4em]">SaukiGlobal Automation</p>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

