import React from 'react';
import { Transaction } from '../types';
import { Zap, ChevronRight } from 'lucide-react';
import ServiceIcon from './ServiceIcon';

interface TransactionTableProps {
  transactions: Transaction[];
  isLoading?: boolean;
  onRowClick?: (tx: Transaction) => void;
}

const isCreditType = (type: string) => {
  const t = (type || '').toLowerCase();
  return t.includes('fund') || t.includes('credit') || t.includes('topup') || t.includes('refund') || t.includes('bonus');
};

const getStatusBadge = (status: string) => {
  const s = (status || '').toLowerCase();
  if (s === 'success' || s === 'successful' || s === '0') {
    return 'text-[#66df75] bg-[#66df75]/10 border-[#66df75]/25';
  }
  if (s === 'failed' || s === 'fail' || s === 'error') {
    return 'text-[#ef4444] bg-[#ef4444]/10 border-[#ef4444]/25';
  }
  if (s === 'processing' || s === 'pending' || s === 'retrying') {
    return 'text-[#f59e0b] bg-[#f59e0b]/10 border-[#f59e0b]/25';
  }
  return 'text-[#e1e3e4]/60 bg-white/5 border-white/10';
};

export default function TransactionTable({ transactions, isLoading, onRowClick }: TransactionTableProps) {
  if (isLoading) {
    return (
      <div className="w-full glass-panel p-6 flex flex-col items-center justify-center gap-3 animate-pulse">
        <div className="w-7 h-7 border-2 border-[#66df75] border-t-transparent rounded-full animate-spin"></div>
        <p className="text-[10px] font-black uppercase tracking-widest text-[#e1e3e4]/50">Syncing Activity...</p>
      </div>
    );
  }

  if (!transactions || transactions.length === 0) {
    return (
      <div className="w-full glass-panel p-8 flex flex-col items-center justify-center gap-3 text-center">
        <div className="w-11 h-11 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-[#e1e3e4]/30">
          <Zap size={20} />
        </div>
        <p className="text-xs font-bold uppercase tracking-widest text-[#e1e3e4]/45">No recent activity</p>
      </div>
    );
  }

  return (
    <div className="w-full glass-panel overflow-hidden divide-y divide-white/5">
      {transactions.map((tx) => {
        const isCredit = isCreditType(tx.type);
        const isPending = tx.status === 'Pending' || tx.status === 'Processing';
        const primaryTitle = tx.details && tx.details.trim().length > 0 ? tx.details : tx.type;

        return (
          <button
            key={tx.id}
            type="button"
            onClick={() => onRowClick?.(tx)}
            className="w-full px-3.5 py-3 flex items-center justify-between gap-2.5 text-left hover:bg-white/5 active:bg-white/10 transition-colors cursor-pointer group"
          >
            {/* Left: Official Service / Brand Icon + Title + Metadata */}
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <ServiceIcon
                type={tx.type}
                details={tx.details}
                network={tx.network}
                size="sm"
                className="w-10 h-10 transition-transform group-hover:scale-105"
              />

              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-bold text-white truncate leading-snug">
                  {primaryTitle}
                </p>
                <div className="flex items-center gap-1.5 mt-0.5 text-[10px] font-semibold text-[#e1e3e4]/50 truncate">
                  <span className="truncate max-w-[110px]">{tx.type}</span>
                  <span>•</span>
                  <span className="whitespace-nowrap">{tx.date}</span>
                </div>
              </div>
            </div>

            {/* Right: Amount + Status Pill */}
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="flex flex-col items-end gap-1">
                <span
                  className={`text-[13px] font-black tabular-nums tracking-tight ${
                    isCredit ? 'text-[#66df75]' : 'text-white'
                  }`}
                >
                  {isCredit ? '+' : '-'}₦{Number(tx.amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[9px] font-extrabold uppercase tracking-wider ${getStatusBadge(tx.status)}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full bg-current ${isPending ? 'animate-pulse' : ''}`}></span>
                  {tx.status}
                </span>
              </div>
              <ChevronRight size={14} className="text-[#e1e3e4]/25 group-hover:text-[#66df75] transition-colors hidden sm:block" />
            </div>
          </button>
        );
      })}
    </div>
  );
}
