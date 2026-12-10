import React, { useState, useEffect } from 'react';
import {
  ChevronLeft,
  Clock,
  CheckCircle2,
  AlertCircle,
  Search,
  Filter,
  ExternalLink,
  FileText,
  GraduationCap,
} from 'lucide-react';
import { api } from '../services/api';
import { ServiceRequest } from '../types';

interface RequestedServicesProps {
  onBack: () => void;
}

export default function RequestedServices({ onBack }: RequestedServicesProps) {
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showFilterMenu, setShowFilterMenu] = useState(false);

  useEffect(() => {
    const fetchRequests = async () => {
      try {
        const data = await api.getRequests();
        setRequests(data);
      } catch (error) {
        console.error('Failed to fetch requests', error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchRequests();
  }, []);

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'Pending':
        return <Clock size={12} />;
      case 'Processing':
        return <Clock size={12} className="animate-pulse" />;
      case 'Completed':
        return <CheckCircle2 size={12} />;
      case 'Error':
        return <AlertCircle size={12} />;
      default:
        return null;
    }
  };

  const getServiceIcon = (service: string) => {
    if (service.toLowerCase().includes('exam') || service.toLowerCase().includes('cac')) return GraduationCap;
    return FileText;
  };

  const filteredRequests = requests.filter((req) => {
    const matchesSearch =
      req.service.toLowerCase().includes(searchQuery.toLowerCase()) ||
      req.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      req.details.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || req.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="min-h-screen bg-[#111415] text-[#e1e3e4] font-sans mesh-gradient pb-12">
      <div className="mobile-shell relative">
        {/* Sticky Header */}
        <header className="sticky top-0 z-30 safe-top pt-4 pb-3.5 bg-[#111415]/85 backdrop-blur-xl border-b border-white/5 -mx-4 px-4 flex items-center gap-3 mb-4">
          <button
            onClick={onBack}
            className="w-9 h-9 glass-panel flex items-center justify-center hover:bg-white/10 active:scale-95"
          >
            <ChevronLeft size={20} />
          </button>
          <h1 className="text-base font-black tracking-tight">Requested Services</h1>
        </header>

        {/* Search & Filter */}
        <div className="flex gap-2 mb-4">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#e1e3e4]/40" size={16} />
            <input
              type="text"
              placeholder="Search requests..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#66df75]/50 transition-all"
            />
          </div>
          <div className="relative">
            <button
              onClick={() => setShowFilterMenu(!showFilterMenu)}
              className={`w-10 h-10 glass-panel flex items-center justify-center transition-colors ${
                statusFilter !== 'all' ? 'text-[#66df75] border-[#66df75]/30' : 'text-[#e1e3e4]/70'
              }`}
            >
              <Filter size={18} />
            </button>
            {showFilterMenu && (
              <div className="absolute right-0 top-12 w-40 glass-panel border border-white/10 shadow-2xl z-30 overflow-hidden">
                {['all', 'Pending', 'Processing', 'Completed', 'Error'].map((status) => (
                  <button
                    key={status}
                    onClick={() => {
                      setStatusFilter(status);
                      setShowFilterMenu(false);
                    }}
                    className={`w-full text-left px-3.5 py-2.5 text-xs font-bold transition-colors ${
                      statusFilter === status ? 'text-[#66df75] bg-[#66df75]/15' : 'text-[#e1e3e4]/80 hover:bg-white/5'
                    }`}
                  >
                    {status === 'all' ? 'All Status' : status}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Requests List */}
        <div className="space-y-3">
          {isLoading ? (
            <div className="flex justify-center py-12">
              <div className="w-7 h-7 border-2 border-[#66df75] border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : filteredRequests.length > 0 ? (
            filteredRequests.map((req) => {
              const Icon = getServiceIcon(req.service);
              const badgeStyle =
                req.status === 'Completed'
                  ? 'bg-[#66df75]/15 text-[#66df75] border-[#66df75]/25'
                  : req.status === 'Error'
                  ? 'bg-red-500/15 text-red-400 border-red-500/25'
                  : req.status === 'Processing'
                  ? 'bg-sky-500/15 text-sky-400 border-sky-500/25'
                  : 'bg-amber-500/15 text-amber-400 border-amber-500/25';

              return (
                <div key={req.id} className="glass-panel p-4 space-y-3">
                  <div className="flex justify-between items-start gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#66df75]/15 text-[#66df75] flex items-center justify-center shrink-0">
                        <Icon size={18} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-white truncate">{req.service}</h3>
                        <p className="text-[10px] text-[#e1e3e4]/50 font-semibold mt-0.5">{req.date}</p>
                      </div>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-black flex items-center gap-1 shrink-0 ${badgeStyle}`}>
                      {getStatusIcon(req.status)}
                      {req.status}
                    </span>
                  </div>

                  <div className="glass-card p-3">
                    <p className="text-xs text-[#e1e3e4]/75 leading-relaxed break-words">{req.details}</p>
                  </div>

                  <div className="flex justify-between items-center pt-1">
                    <span className="text-xs font-black text-white tabular-nums">₦{req.price.toLocaleString()}</span>
                    <button
                      onClick={() =>
                        alert(
                          `Receipt for ${req.service}\n\nRequest ID: ${req.id}\nDate: ${req.date}\nStatus: ${req.status}\nAmount: ₦${req.price.toLocaleString()}\nDetails: ${req.details}`
                        )
                      }
                      className="text-xs font-bold text-[#66df75] flex items-center gap-1 hover:underline"
                    >
                      View Receipt <ExternalLink size={12} />
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="glass-panel p-10 flex flex-col items-center justify-center text-center gap-3">
              <div className="w-14 h-14 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-center text-[#e1e3e4]/30">
                <FileText size={24} />
              </div>
              <h3 className="text-sm font-black text-white uppercase tracking-wider">
                {requests.length === 0 ? 'No Requests Yet' : 'No Matching Requests'}
              </h3>
              <p className="text-xs text-[#e1e3e4]/50 max-w-[220px]">
                {requests.length === 0 ? 'Your manual service requests will appear here.' : 'Try adjusting your search or filter.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
