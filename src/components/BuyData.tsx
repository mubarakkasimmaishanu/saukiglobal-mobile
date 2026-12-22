import React, { useState, useEffect } from 'react';
import {
  Wallet,
  Phone,
  ChevronDown,
  Lock,
  CheckCircle2,
  Wifi,
  Contact,
  Share2,
  Copy,
  ChevronLeft,
  ArrowRight,
  ShieldCheck,
  Download,
  AlertCircle,
  RefreshCcw
} from 'lucide-react';
import PinInput from './PinInput';
import { ServiceSuccessIcon } from './ServiceIcon';
import { api } from '../services/api';
import { useUser } from '../context/UserContext';
import { downloadReceiptImage, shareReceiptAsImage } from '../services/receiptShare';

interface BuyDataProps {
  onBack: () => void;
  onFund: () => void;
}

interface NetworkProvider {
  id: string | number;
  network: string;
  networkStatus: string;
}

interface DataPlan {
  id: string | number;
  name: string;
  price: number;
  type: string;
  network_id: string | number;
  validity?: string;
}

export default function BuyData({ onBack, onFund }: BuyDataProps) {
  const { user, refreshUser } = useUser();
  const [step, setStep] = useState('form'); // 'form', 'pin', 'success'
  const [phone, setPhone] = useState('');
  const [networksList, setNetworksList] = useState<NetworkProvider[]>([]);
  const [dataPlans, setDataPlans] = useState<DataPlan[]>([]);
  const [planTypesList, setPlanTypesList] = useState<string[]>([]);
  const [selectedNetworkId, setSelectedNetworkId] = useState<string | number>('');
  const [selectedPlanType, setSelectedPlanType] = useState<string>('');
  const [selectedPlanId, setSelectedPlanId] = useState<string | number>('');
  
  // UI states
  const [isLoadingNetworks, setIsLoadingNetworks] = useState(true);
  const [isLoadingPlans, setIsLoadingPlans] = useState(false);
  const [transactionPin, setTransactionPin] = useState(['', '', '', '']);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receiptData, setReceiptData] = useState<any>(null);

  // Styling attributes matching brand logos
  const networkStyles: Record<string, { color: string; label: string }> = {
    mtn: { color: '#ffcb05', label: 'MTN' },
    airtel: { color: '#ff0000', label: 'Airtel' },
    glo: { color: '#39b54a', label: 'GLO' },
    '9mobile': { color: '#00573d', label: '9mobile' }
  };

  const phonePrefixes: Record<string, string[]> = {
    mtn: ['0803', '0806', '0814', '0810', '0813', '0816', '0703', '0706', '0903', '0906'],
    airtel: ['0802', '0808', '0812', '0701', '0708', '0902', '0907', '0901'],
    glo: ['0805', '0807', '0811', '0815', '0705', '0905'],
    '9mobile': ['0809', '0818', '0817', '0909', '0908']
  };

  useEffect(() => {
    fetchNetworks();
  }, []);

  const fetchNetworks = async () => {
    setIsLoadingNetworks(true);
    setError(null);
    try {
      const res = await api.getAirtimeNetworks();
      if (res.success && Array.isArray(res.data)) {
        setNetworksList(res.data);
      } else {
        setError('Failed to fetch data billing nodes.');
      }
    } catch (err) {
      setError('Connection to data provider server failed.');
    } finally {
      setIsLoadingNetworks(false);
    }
  };

  // Robust helper to extract plan type from plan properties or plan name
  const getPlanTypeFromObject = (p: DataPlan): string => {
    if (p.type && typeof p.type === 'string' && p.type.trim()) return p.type.trim();
    if ((p as any).plan_type && typeof (p as any).plan_type === 'string' && (p as any).plan_type.trim()) return (p as any).plan_type.trim();
    if ((p as any).network_type && typeof (p as any).network_type === 'string' && (p as any).network_type.trim()) return (p as any).network_type.trim();
    if ((p as any).category && typeof (p as any).category === 'string' && (p as any).category.trim()) return (p as any).category.trim();
    
    // Parse plan type from name string if no explicit type field exists
    const name = (p.name || '').toUpperCase();
    if (name.includes('CORPORATE') || name.includes('CG')) return 'Corporate Gifting';
    if (name.includes('SME')) return 'SME';
    if (name.includes('GIFTING')) return 'Gifting';
    if (name.includes('DIRECT') || name.includes('VTU')) return 'Direct';
    
    return 'General';
  };

  // Automatically fetch plans and plan types when selected network or plan type changes
  useEffect(() => {
    if (selectedNetworkId) {
      fetchPlansAndTypes(selectedNetworkId, selectedPlanType);
    } else {
      setDataPlans([]);
      setPlanTypesList([]);
      setSelectedPlanType('');
      setSelectedPlanId('');
    }
  }, [selectedNetworkId, selectedPlanType]);

  const fetchPlansAndTypes = async (netId: string | number, planType?: string) => {
    setIsLoadingPlans(true);
    setError(null);
    try {
      // Fetch data plans and plan types dynamically from backend
      const [plansRes, typesRes] = await Promise.all([
        api.getDataPlans(netId, planType),
        api.getDataPlanTypes(netId).catch(() => ({ success: false, data: [] }))
      ]);

      const fetchedPlans: DataPlan[] = (plansRes.success && Array.isArray(plansRes.data)) ? plansRes.data : [];
      setDataPlans(fetchedPlans);

      // Dynamically extract active plan types from API or plan objects
      let types: string[] = [];
      if (typesRes.success && Array.isArray(typesRes.data) && typesRes.data.length > 0) {
        types = typesRes.data.map((t: any) => typeof t === 'string' ? t : (t.type || t.plan_type || t.name)).filter(Boolean);
      }
      
      if (fetchedPlans.length > 0) {
        const extracted = Array.from(new Set(fetchedPlans.map((p) => getPlanTypeFromObject(p)).filter(Boolean)));
        types = Array.from(new Set([...types, ...extracted]));
      }

      // Filter out duplicate or empty plan types
      types = Array.from(new Set(types.filter(t => t && t.trim() !== '' && t.toLowerCase() !== 'all')));

      setPlanTypesList(types);

      if (!plansRes.success && fetchedPlans.length === 0) {
        setError(plansRes.message || 'No packages found for this network.');
      }
    } catch (err) {
      setDataPlans([]);
      setPlanTypesList([]);
      setError('Failed to download bundles. Retry.');
    } finally {
      setIsLoadingPlans(false);
    }
  };

  // Automatic Prefix Detector
  useEffect(() => {
    if (phone.length >= 4) {
      const prefix = phone.substring(0, 4);
      let detectedKey = '';
      for (const [key, prefixes] of Object.entries(phonePrefixes)) {
        if (prefixes.includes(prefix)) {
          detectedKey = key;
          break;
        }
      }

      if (detectedKey) {
        const style = networkStyles[detectedKey];
        const match = networksList.find(
          (n) => n.network.toLowerCase() === style.label.toLowerCase()
        );
        if (match && selectedNetworkId !== match.id) {
          setSelectedNetworkId(match.id);
          setSelectedPlanId('');
        }
      }
    }
  }, [phone, networksList]);

  // Filter plans based on selected plan type with graceful fallback to all plans if zero match
  const matchingPlans = dataPlans.filter((p) => {
    if (!selectedPlanType || selectedPlanType.trim() === '' || selectedPlanType.toLowerCase() === 'all' || selectedPlanType.toLowerCase() === 'all plan types') {
      return true;
    }
    const pType = getPlanTypeFromObject(p).toLowerCase();
    const selType = selectedPlanType.toLowerCase();
    return pType === selType || pType.includes(selType) || selType.includes(pType);
  });

  const filteredPlans = ((matchingPlans.length > 0) ? matchingPlans : dataPlans)
    .slice()
    .sort((a, b) => Number(a.price) - Number(b.price));

  const selectedPlan = dataPlans.find(p => p.id.toString() === selectedPlanId.toString());
  const activeNetwork = networksList.find(n => n.id === selectedNetworkId);
  const activeStyle = activeNetwork ? (networkStyles[activeNetwork.network.toLowerCase()] || { color: '#888888', label: activeNetwork.network }) : null;

  const handleProcessForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNetworkId || !phone || !selectedPlanId || phone.length < 11) return;
    
    if (activeNetwork && activeNetwork.networkStatus.toLowerCase() !== 'on') {
      setError(`${activeNetwork.network} services are currently offline.`);
      return;
    }
    setError(null);
    setStep('pin');
  };

  const handleConfirmPurchase = async (pinParam?: string | React.MouseEvent) => {
    setIsProcessing(true);
    setError(null);
    try {
      const finalPin = typeof pinParam === 'string' ? pinParam : transactionPin.join('');
      if (!finalPin || finalPin.length !== 4) {
        throw new Error('Please enter a valid 4-digit transaction PIN.');
      }
      
      const res = await api.buyData(
        selectedNetworkId,
        selectedPlanId,
        phone,
        finalPin
      );
      if (res.success) {
        setReceiptData(res.data || res);
        await refreshUser();
        setStep('success');
      } else {
        setError(res.message);
        setStep('form');
      }
    } catch (err: any) {
      setError(err.message || 'Transaction failed. Please try again.');
      setStep('form');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#111415] text-[#e1e3e4] font-sans mesh-gradient">
      <div className="mobile-shell relative pb-12">
        
        {/* Header */}
        <header className="pt-5 pb-4 safe-top flex items-center gap-3">
          <button
            onClick={step === 'form' ? onBack : () => setStep('form')}
            className="w-10 h-10 glass-panel flex items-center justify-center hover:bg-white/10"
          >
            <ChevronLeft size={20} />
          </button>
          <h1 className="text-lg font-bold tracking-tight">Data Bundle</h1>
        </header>

        {step === 'form' && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Balance banner */}
            <div className="glass-panel p-4 mb-8 flex items-center justify-between border-emerald-500/10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#66df75]/10 flex items-center justify-center text-[#66df75]">
                  <Wallet size={20} />
                </div>
                <div>
                  <p className="text-[10px] font-black text-[#e1e3e4]/40 uppercase tracking-widest">Available</p>
                  <p className="text-sm font-black text-white">₦{(user?.balance || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                </div>
              </div>
              <button onClick={onFund} className="text-[10px] font-black text-[#66df75] hover:underline uppercase tracking-widest">Refill</button>
            </div>

            {error && (
              <div className="mb-6 p-4 bg-[#ef4444]/10 border border-[#ef4444]/20 text-[#ef4444] text-xs font-bold rounded-xl animate-in shake">
                {error}
              </div>
            )}

            {isLoadingNetworks ? (
              <div className="flex flex-col items-center justify-center py-16 gap-3">
                <RefreshCcw size={24} className="animate-spin text-[#66df75]" />
                <p className="text-xs text-[#e1e3e4]/50 font-bold uppercase tracking-wider">Retrieving billing nodes...</p>
              </div>
            ) : (
              <form onSubmit={handleProcessForm} className="space-y-6">
                {/* Phone Input */}
                <div className="space-y-3">
                  <div className="flex justify-between items-center px-1">
                    <label className="text-[10px] font-black text-[#66df75] uppercase tracking-widest">Recipient Number</label>
                    {activeStyle && (
                      <span className="text-[9px] font-black uppercase px-2 py-1 rounded-md bg-white/5 text-white flex items-center gap-1.5 border border-white/5">
                        <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: activeStyle.color }}></div>
                        {activeStyle.label}
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type="tel"
                      maxLength={11}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                      className="w-full bg-white/5 border border-white/10 rounded-2xl py-5 px-6 text-xl font-bold text-white focus:outline-none focus:ring-2 focus:ring-[#66df75]/50 transition-all tracking-widest"
                      placeholder="0800 000 0000"
                    />
                    <button type="button" className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-[#66df75] hover:bg-[#66df75]/10 rounded-xl transition-colors">
                      <Contact size={20} />
                    </button>
                  </div>
                </div>

                {/* Network Selection Grid (Dynamic) */}
                <div className="space-y-3">
                  <label className="text-[10px] font-black text-[#66df75] uppercase tracking-widest px-1">Network Provider</label>
                  <div className="grid grid-cols-4 gap-3">
                    {networksList.map((net) => {
                      const lowerName = net.network.toLowerCase();
                      const style = networkStyles[lowerName] || { color: '#888888', label: net.network };
                      const isSelected = selectedNetworkId === net.id;
                      const isOffline = net.networkStatus.toLowerCase() !== 'on';

                      return (
                        <button
                          key={net.id}
                          type="button"
                          disabled={isOffline}
                          onClick={() => {
                            setSelectedNetworkId(net.id);
                            setSelectedPlanId('');
                            setError(null);
                          }}
                          className={`py-3 px-2 rounded-xl border font-bold text-[10px] uppercase tracking-wider transition-all flex flex-col items-center gap-2 relative ${
                            isSelected 
                              ? 'border-[#66df75] bg-[#66df75]/5 text-[#66df75] shadow-lg shadow-[#66df75]/5' 
                              : 'bg-white/5 border-white/10 text-[#e1e3e4]/60 hover:bg-white/10'
                          } ${isOffline ? 'opacity-40 grayscale cursor-not-allowed' : ''}`}
                        >
                          <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center p-1 border border-white/5">
                            <img
                              src={`/icons/${lowerName}.png`}
                              alt={style.label}
                              className="w-full h-full object-contain rounded-md"
                              onError={(e) => {
                                e.currentTarget.src = '/icons/others.png';
                              }}
                            />
                          </div>
                          <span>{style.label}</span>
                          {isOffline && (
                            <span className="absolute -top-1 -right-1 bg-red-600 text-white text-[8px] font-black px-1.5 py-0.5 rounded-full scale-75">
                              OFF
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Plan Type Selector (Dynamic from Backend) */}
                <div className="space-y-3">
                  <div className="flex justify-between items-center px-1">
                    <label className="text-[10px] font-black text-[#66df75] uppercase tracking-widest">
                      Plan Type
                    </label>
                    {selectedPlanType && (
                      <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded bg-[#66df75]/10 text-[#66df75] border border-[#66df75]/20">
                        {selectedPlanType}
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <div className="absolute left-6 top-1/2 -translate-y-1/2 text-[#66df75] pointer-events-none">
                      <ChevronDown size={20} />
                    </div>
                    <select
                      value={selectedPlanType}
                      onChange={(e) => {
                        setSelectedPlanType(e.target.value);
                        setSelectedPlanId('');
                      }}
                      disabled={!selectedNetworkId || isLoadingPlans}
                      className="w-full bg-[#111415] border border-white/10 rounded-2xl py-5 pl-14 pr-12 text-sm font-bold text-white focus:outline-none focus:ring-2 focus:ring-[#66df75]/50 transition-all appearance-none disabled:opacity-30 cursor-pointer"
                    >
                      <option value="" className="bg-[#111415]">
                        {!selectedNetworkId
                          ? 'Select network first'
                          : isLoadingPlans
                            ? 'Loading plan types...'
                            : 'All Plan Types'}
                      </option>
                      {planTypesList.map((type) => (
                        <option key={type} value={type} className="bg-[#111415]">
                          {type}
                        </option>
                      ))}
                    </select>
                    <div className="absolute right-6 top-1/2 -translate-y-1/2 pointer-events-none text-[#e1e3e4]/30">
                      <ChevronDown size={20} />
                    </div>
                  </div>
                </div>

                {/* Data Plan Selector (Filtered by Network + Plan Type) */}
                <div className="space-y-3">
                  <label className="text-[10px] font-black text-[#66df75] uppercase tracking-widest px-1">Select Data Plan</label>
                  <div className="relative">
                    <div className="absolute left-6 top-1/2 -translate-y-1/2 text-[#66df75] pointer-events-none">
                      {isLoadingPlans ? (
                        <RefreshCcw size={20} className="animate-spin" />
                      ) : (
                        <Wifi size={20} />
                      )}
                    </div>
                    <select
                      value={selectedPlanId}
                      onChange={(e) => setSelectedPlanId(e.target.value)}
                      disabled={!selectedNetworkId || isLoadingPlans || filteredPlans.length === 0}
                      className="w-full bg-[#111415] border border-white/10 rounded-2xl py-5 pl-14 pr-12 text-sm font-bold text-white focus:outline-none focus:ring-2 focus:ring-[#66df75]/50 transition-all appearance-none disabled:opacity-30 cursor-pointer"
                    >
                      <option value="" disabled className="bg-[#111415]">
                        {isLoadingPlans 
                          ? 'Loading plans...' 
                          : selectedNetworkId 
                            ? filteredPlans.length === 0 
                              ? 'No packages available for selected type' 
                              : 'Select package' 
                            : 'Select network first'}
                      </option>
                      {filteredPlans.map(p => (
                        <option key={p.id} value={p.id} className="bg-[#111415]">
                          {p.name} {p.validity ? `(${p.validity})` : ''} — ₦{Number(p.price).toLocaleString()}
                        </option>
                      ))}
                    </select>
                    <div className="absolute right-6 top-1/2 -translate-y-1/2 pointer-events-none text-[#e1e3e4]/30">
                      <ChevronDown size={20} />
                    </div>
                  </div>
                </div>

                {/* Selected Plan Details & Price Display Card */}
                {selectedPlan && (
                  <div className="glass-panel p-5 border-[#66df75]/20 bg-[#66df75]/5 rounded-2xl space-y-3 animate-in fade-in duration-300">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-black text-[#66df75] uppercase tracking-widest">Plan Name</span>
                      <span className="text-sm font-bold text-white">{selectedPlan.name}</span>
                    </div>
                    {selectedPlan.validity && (
                      <div className="flex justify-between items-center border-t border-white/5 pt-2">
                        <span className="text-[10px] font-black text-[#e1e3e4]/40 uppercase tracking-widest">Validity</span>
                        <span className="text-xs font-bold text-[#e1e3e4]">{selectedPlan.validity}</span>
                      </div>
                    )}
                    {(selectedPlan.type || (selectedPlan as any).plan_type) && (
                      <div className="flex justify-between items-center border-t border-white/5 pt-2">
                        <span className="text-[10px] font-black text-[#e1e3e4]/40 uppercase tracking-widest">Plan Type</span>
                        <span className="text-xs font-bold text-[#66df75] px-2.5 py-0.5 rounded-full bg-[#66df75]/10 border border-[#66df75]/20">
                          {selectedPlan.type || (selectedPlan as any).plan_type}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between items-center border-t border-white/5 pt-2">
                      <span className="text-[10px] font-black text-[#e1e3e4]/40 uppercase tracking-widest">Price</span>
                      <span className="text-xl font-black text-[#66df75]">₦{Number(selectedPlan.price).toLocaleString()}</span>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={!selectedNetworkId || !selectedPlanId || phone.length < 11 || isLoadingPlans}
                  className="w-full btn-primary py-5 flex justify-center items-center gap-3 disabled:opacity-50 disabled:grayscale transition-all"
                >
                  <span className="uppercase tracking-[0.1em] font-black text-sm">Review Purchase</span>
                  <ArrowRight size={20} />
                </button>
              </form>
            )}
          </div>
        )}

        {step === 'pin' && (
          <div className="animate-in slide-in-from-bottom-8 duration-500 pt-8">
            <div className="text-center mb-10">
              <div className="w-20 h-20 bg-[#66df75]/10 rounded-3xl flex items-center justify-center mx-auto mb-6 text-[#66df75]">
                <ShieldCheck size={40} />
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">Authorize Payment</h2>
              <p className="text-xs text-[#e1e3e4]/40 font-medium px-8 leading-relaxed">
                Purchase <span className="text-white font-bold">{selectedPlan?.name}</span> for <span className="text-white font-bold">{phone}</span>?
              </p>
            </div>

            <PinInput
              pin={transactionPin}
              setPin={setTransactionPin}
              onComplete={handleConfirmPurchase}
              disabled={isProcessing}
            />

            <button
              onClick={handleConfirmPurchase}
              disabled={isProcessing || transactionPin.join('').length !== 4}
              className="w-full btn-primary py-5 mt-12 flex justify-center items-center gap-3"
            >
              {isProcessing ? (
                <div className="w-5 h-5 border-2 border-[#111415] border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <span className="uppercase tracking-[0.1em] font-black text-sm">Pay ₦{selectedPlan ? Number(selectedPlan.price).toLocaleString() : '0'}</span>
              )}
            </button>
          </div>
        )}

        {step === 'success' && (
          <div className="animate-in zoom-in-95 duration-500 pt-8">
            <div className="glass-panel p-8 text-center relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-[#66df75]"></div>
              
              <div className="mb-6">
                <ServiceSuccessIcon type="data" network={networksList.find((n) => n.id === selectedNetworkId)?.network || ''} details={selectedPlan?.name || ''} />
              </div>
              
              <h2 className="text-2xl font-black text-white mb-1">Data Delivered</h2>
              <p className="text-[10px] text-[#66df75] font-black uppercase tracking-[0.3em] mb-8">Secure Transaction</p>

              <div className="space-y-4 text-left mb-8">
                <div className="flex justify-between items-center py-3 border-b border-white/5">
                  <span className="text-[10px] font-bold text-[#e1e3e4]/40 uppercase">Plan</span>
                  <span className="text-sm font-bold text-white">{selectedPlan?.name}</span>
                </div>
                <div className="flex justify-between items-center py-3 border-b border-white/5">
                  <span className="text-[10px] font-bold text-[#e1e3e4]/40 uppercase">Recipient</span>
                  <span className="text-sm font-bold text-white">{phone}</span>
                </div>
                <div className="flex justify-between items-center py-3 border-b border-white/5">
                  <span className="text-[10px] font-bold text-[#e1e3e4]/40 uppercase">Amount</span>
                  <span className="text-sm font-bold text-[#66df75]">₦{selectedPlan ? Number(selectedPlan.price).toLocaleString() : '0'}</span>
                </div>
                <div className="flex justify-between items-center py-3">
                  <span className="text-[10px] font-bold text-[#e1e3e4]/40 uppercase">Reference</span>
                  <span className="text-[10px] font-mono font-bold text-white/60">{receiptData?.reference || 'SG-DAT-88172'}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-4">
                <button
                  type="button"
                  onClick={() => {
                    const opName = networksList.find((n) => n.id === selectedNetworkId)?.network || '';
                    downloadReceiptImage({
                      id: String(receiptData?.reference || `SG-DAT-${Date.now()}`),
                      type: 'Data',
                      amount: selectedPlan ? Number(selectedPlan.price) : 0,
                      status: 'Success',
                      date: new Date().toLocaleString(),
                      details: selectedPlan?.name || 'Data Bundle Purchase',
                      recipient: phone,
                      network: opName || undefined,
                    });
                  }}
                  className="glass-panel py-3.5 flex items-center justify-center gap-2 text-xs font-bold hover:bg-white/10 cursor-pointer"
                >
                  <Download size={16} /> Save Image
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const opName = networksList.find((n) => n.id === selectedNetworkId)?.network || '';
                    shareReceiptAsImage({
                      id: String(receiptData?.reference || `SG-DAT-${Date.now()}`),
                      type: 'Data',
                      amount: selectedPlan ? Number(selectedPlan.price) : 0,
                      status: 'Success',
                      date: new Date().toLocaleString(),
                      details: selectedPlan?.name || 'Data Bundle Purchase',
                      recipient: phone,
                      network: opName || undefined,
                    });
                  }}
                  className="glass-panel py-3.5 flex items-center justify-center gap-2 text-xs font-bold hover:bg-white/10 cursor-pointer"
                >
                  <Share2 size={16} /> Share Image
                </button>
              </div>

              <button
                onClick={() => {
                  setStep('form');
                  setPhone('');
                  setSelectedNetworkId('');
                  setSelectedPlanId('');
                  setTransactionPin(['', '', '', '']);
                  onBack();
                }}
                className="w-full btn-primary py-4 mt-2"
              >
                Done
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
