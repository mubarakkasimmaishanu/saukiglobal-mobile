import React, { useState, useEffect } from 'react';
import {
  Shield,
  Lock,
  ChevronRight,
  MessageCircle,
  LogOut,
  Award,
  CheckCircle2,
  ChevronLeft,
  FileText,
  Trash2,
  Sun,
  Moon,
  Sparkles,
  Fingerprint
} from 'lucide-react';
import SecurityPassword from './profile/SecurityPassword';
import TransactionPinSettings from './profile/TransactionPinSettings';
import DeleteAccount from './profile/DeleteAccount';
import PrivacyTerms from './PrivacyTerms';
import DeveloperAttribution from './DeveloperAttribution';
import { useUser } from '../context/UserContext';
import { useNavigation } from '../context/NavigationContext';
import { useTheme } from '../context/ThemeContext';
import { useAppMirror } from '../context/AppMirrorContext';
import { api } from '../services/api';
import {
  isBiometricAvailable,
  getStoredBiometricState,
  saveStoredBiometricState,
  enrollDeviceBiometric,
} from '../services/biometric';

interface ProfileSettingsProps {
  onBack: () => void;
  onLogout: () => void;
  onViewPricing: () => void;
  onViewSupport: () => void;
  onNavigate?: (view: any) => void;
  appConfig?: any;
}

type ProfileView = 'main' | 'personal' | 'password' | 'pin' | 'privacy' | 'terms' | 'delete';

export default function ProfileSettings({ onBack, onLogout, onViewPricing, onViewSupport, onNavigate, appConfig }: ProfileSettingsProps) {
  const { user, loading, logout } = useUser();
  const { registerBackHandler } = useNavigation();
  const { theme, allowThemeSwitch, setTheme } = useTheme();
  const { bootstrap, isFeatureEnabled } = useAppMirror();
  const [currentView, setCurrentView] = useState<ProfileView>('main');

  // Biometric / Fingerprint Security state
  const [bioSupported, setBioSupported] = useState<boolean>(false);
  const [bioLoginOn, setBioLoginOn] = useState<boolean>(() => !!getStoredBiometricState()?.loginEnabled);
  const [bioPurchaseOn, setBioPurchaseOn] = useState<boolean>(() => !!getStoredBiometricState()?.purchaseEnabled);
  const [bioPinPromptTarget, setBioPinPromptTarget] = useState<'login' | 'purchase' | null>(null);
  const [bioPinInput, setBioPinInput] = useState<string>('');
  const [bioBusy, setBioBusy] = useState<boolean>(false);
  const [bioFeedback, setBioFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    isBiometricAvailable().then(setBioSupported).catch(() => setBioSupported(false));
  }, []);

  const handleToggleBiometric = async (target: 'login' | 'purchase') => {
    setBioFeedback(null);
    const currentlyOn = target === 'login' ? bioLoginOn : bioPurchaseOn;

    // Turning OFF is instant (no PIN needed)
    if (currentlyOn) {
      setBioBusy(true);
      try {
        const nextLogin = target === 'login' ? false : bioLoginOn;
        const nextPurchase = target === 'purchase' ? false : bioPurchaseOn;
        const res = await api.biometricSettings({
          biometric_login_enabled: nextLogin,
          biometric_purchase_enabled: nextPurchase,
        });
        if (!res.success) throw new Error(res.message);
        setBioLoginOn(nextLogin);
        setBioPurchaseOn(nextPurchase);
        const stored = getStoredBiometricState();
        if (stored) {
          saveStoredBiometricState({ ...stored, loginEnabled: nextLogin, purchaseEnabled: nextPurchase });
        }
        setBioFeedback({ type: 'ok', text: `Fingerprint ${target} disabled.` });
      } catch (err: any) {
        setBioFeedback({ type: 'err', text: err?.message || 'Unable to update fingerprint setting.' });
      } finally {
        setBioBusy(false);
      }
      return;
    }

    // Turning ON requires 4-digit Transaction PIN + OS Fingerprint verification
    setBioPinInput('');
    setBioPinPromptTarget(target);
  };

  const handleConfirmEnableBiometric = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bioPinPromptTarget || !/^\d{4}$/.test(bioPinInput) || !user?.email) {
      setBioFeedback({ type: 'err', text: 'Please enter your valid 4-digit Transaction PIN.' });
      return;
    }
    setBioBusy(true);
    setBioFeedback(null);
    try {
      const nextLogin = bioPinPromptTarget === 'login' ? true : bioLoginOn;
      const nextPurchase = bioPinPromptTarget === 'purchase' ? true : bioPurchaseOn;

      const enrolled = await enrollDeviceBiometric({
        email: user.email,
        name: `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email,
        pin: bioPinInput,
        enableLogin: nextLogin,
        enablePurchase: nextPurchase,
      });

      setBioLoginOn(enrolled.loginEnabled);
      setBioPurchaseOn(enrolled.purchaseEnabled);
      setBioPinPromptTarget(null);
      setBioPinInput('');
      setBioFeedback({ type: 'ok', text: `Fingerprint ${bioPinPromptTarget} enabled on this device!` });
    } catch (err: any) {
      setBioFeedback({ type: 'err', text: err?.message || 'Fingerprint enrollment failed.' });
    } finally {
      setBioBusy(false);
    }
  };

  useEffect(() => {
    if (currentView !== 'main') {
      const unregister = registerBackHandler(() => {
        setCurrentView('main');
        return true;
      });
      return unregister;
    }
  }, [currentView, registerBackHandler]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#111415] flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-[#66df75] border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  const isReseller = user?.isReseller ?? false;

  const SettingsGroup = ({ title, children }: { title: string, children: React.ReactNode }) => (
    <div className="mb-8">
      <h3 className="text-[10px] font-black text-[#66df75] uppercase tracking-[0.2em] mb-4 px-1">{title}</h3>
      <div className="glass-panel overflow-hidden border border-white/5 shadow-xl">
        {children}
      </div>
    </div>
  );

  const SettingsItem = ({
    icon: Icon,
    title,
    subtitle,
    color = "text-[#e1e3e4]",
    bg = "bg-white/5",
    isLast = false,
    onClick
  }: {
    icon: any,
    title: string,
    subtitle?: string,
    color?: string,
    bg?: string,
    isLast?: boolean,
    onClick?: () => void
  }) => (
    <button
      onClick={onClick}
      className={`w-full flex items-center justify-between p-4 bg-transparent hover:bg-white/5 active:bg-white/10 transition-colors text-left ${!isLast ? 'border-b border-white/5' : ''}`}
    >
      <div className="flex items-center gap-4">
        <div className={`p-2.5 rounded-xl ${bg} ${color} flex items-center justify-center`}>
          <Icon size={18} />
        </div>
        <div>
          <h4 className="text-sm font-bold text-white">{title}</h4>
          {subtitle && <p className="text-xs text-[#e1e3e4]/40 mt-0.5 font-medium">{subtitle}</p>}
        </div>
      </div>
      <ChevronRight size={16} className="text-white/20" />
    </button>
  );

  if (currentView === 'password') {
    return <SecurityPassword onBack={() => setCurrentView('main')} />;
  }

  if (currentView === 'pin') {
    return <TransactionPinSettings onBack={() => setCurrentView('main')} />;
  }

  if (currentView === 'privacy') {
    return <PrivacyTerms mode="privacy" onBack={() => setCurrentView('main')} />;
  }

  if (currentView === 'terms') {
    return <PrivacyTerms mode="terms" onBack={() => setCurrentView('main')} />;
  }

  if (currentView === 'delete') {
    return (
      <DeleteAccount
        onBack={() => setCurrentView('main')}
        onDeleted={() => {
          logout();
          onLogout();
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#111415] text-[#e1e3e4] font-sans pb-24 mesh-gradient">
      <div className="mobile-shell relative">

        {/* Header */}
        <header className="pt-5 pb-4 safe-top flex justify-between items-center bg-transparent">
          <div className="flex items-center gap-4">
            <button
              onClick={onBack}
              className="w-10 h-10 glass-panel flex items-center justify-center hover:bg-white/10 transition-colors"
            >
              <ChevronLeft size={20} />
            </button>
            <h1 className="text-lg font-bold tracking-tight">Profile Settings</h1>
          </div>
          <div className="w-9 h-9 rounded-xl overflow-hidden bg-[#051a10] p-1 shadow-md ring-1 ring-emerald-500/25 shrink-0 flex items-center justify-center">
            <img src="/saukilogo.png" alt="SaukiGlobal Logo" className="w-full h-full object-contain rounded-lg" />
          </div>
        </header>

        {/* User Card */}
        <div className="glass-panel p-5 border-white/5 mb-6 flex items-center gap-4 shadow-xl relative overflow-hidden">
          <div className="relative shrink-0">
            <div className="w-14 h-14 bg-gradient-to-tr from-[#66df75] to-[#4ade80] rounded-full flex items-center justify-center text-[#111415] font-black text-xl shadow-lg">
              {user?.firstName?.charAt(0) || 'U'}
            </div>
            <div className="absolute bottom-0 right-0 w-4.5 h-4.5 bg-[#66df75] border-2 border-[#111415] rounded-full flex items-center justify-center">
              <CheckCircle2 size={10} className="text-[#111415]" />
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-white leading-tight truncate">{user?.firstName} {user?.lastName}</h2>
            <p className="text-xs text-[#e1e3e4]/50 font-medium mt-1 truncate">{user?.phone}</p>
            {isReseller && (
              <div className="mt-2 inline-flex items-center gap-1 bg-[#66df75]/15 text-[#66df75] border-[#66df75]/30 px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest border">
                <Award size={10} />
                <span>Reseller Pro</span>
              </div>
            )}
          </div>
        </div>

        {/* Referral & Reseller Summary Card */}
        <div className="glass-panel p-5 border-white/5 mb-6 space-y-4 shadow-xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black text-[#66df75] uppercase tracking-widest">Referral & Commission</span>
            </div>
            {onNavigate && (
              <button
                onClick={() => onNavigate('referrals')}
                className="text-[10px] font-bold text-[#66df75] uppercase tracking-widest hover:underline flex items-center gap-1"
              >
                View Hub <ChevronRight size={12} />
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-3 rounded-xl bg-black/40 border border-white/5">
              <p className="text-[9px] font-bold text-[#e1e3e4]/40 uppercase tracking-widest mb-1">Code (Phone)</p>
              <p className="text-xs font-mono font-bold text-white truncate">{user?.phone || user?.referralCode || 'N/A'}</p>
            </div>
            <div className="p-3 rounded-xl bg-black/40 border border-white/5">
              <p className="text-[9px] font-bold text-[#e1e3e4]/40 uppercase tracking-widest mb-1">Total Referrals</p>
              <p className="text-base font-black text-white">{user?.totalReferrals || 0}</p>
            </div>
            <div className="p-3 rounded-xl bg-black/40 border border-white/5">
              <p className="text-[9px] font-bold text-[#e1e3e4]/40 uppercase tracking-widest mb-1">Commission</p>
              <p className="text-base font-black text-[#66df75]">₦{(user?.commissionBalance || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
            </div>
          </div>

          {onNavigate && (
            <div className="flex gap-2 pt-1">
              {!isReseller ? (
                <button
                  onClick={() => onNavigate('reseller-upgrade')}
                  className="flex-1 py-2.5 rounded-xl bg-[#66df75] text-[#111415] font-black text-[10px] uppercase tracking-wider flex items-center justify-center gap-1 active:scale-95 transition-all"
                >
                  <Award size={12} /> Upgrade to Reseller
                </button>
              ) : (
                <button
                  onClick={() => onNavigate('reseller-upgrade')}
                  className="flex-1 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white font-bold text-[10px] uppercase tracking-wider flex items-center justify-center gap-1 hover:bg-white/10 transition-all"
                >
                  <Award size={12} /> Reseller Benefits
                </button>
              )}
              <button
                onClick={() => onNavigate('referrals')}
                className="flex-1 py-2.5 rounded-xl bg-white/5 border border-white/10 text-[#66df75] font-bold text-[10px] uppercase tracking-wider flex items-center justify-center gap-1 hover:bg-white/10 transition-all"
              >
                Share Referral Link
              </button>
            </div>
          )}
        </div>



        {/* Appearance / Theme Switcher */}
        {allowThemeSwitch && (
          <SettingsGroup title="Appearance">
            <div className="p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                    <Sparkles size={18} />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white">App Theme</h4>
                    <p className="text-xs text-[#e1e3e4]/40 mt-0.5 font-medium">
                      Switch between Dark Emerald &amp; White Liquid Glass
                    </p>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setTheme('dark_emerald', true)}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold border transition-all active:scale-95 ${
                    theme === 'dark_emerald'
                      ? 'bg-[#66df75] text-[#111415] border-[#66df75] shadow-md'
                      : 'bg-white/5 text-white border-white/10 hover:bg-white/10'
                  }`}
                >
                  <Moon size={14} />
                  <span>Dark Emerald</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('white_liquid_glass', true)}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold border transition-all active:scale-95 ${
                    theme === 'white_liquid_glass'
                      ? 'bg-[#66df75] text-[#111415] border-[#66df75] shadow-md'
                      : 'bg-white/5 text-white border-white/10 hover:bg-white/10'
                  }`}
                >
                  <Sun size={14} />
                  <span>Liquid Glass</span>
                </button>
              </div>
            </div>
          </SettingsGroup>
        )}

        {/* Fingerprint / Biometric Security Controls (User Toggle for Login & Purchases) */}
        {isFeatureEnabled('enable_biometrics', true) && (
          <SettingsGroup title="Fingerprint Security">
            <div className="p-4 space-y-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0">
                    <Fingerprint size={18} />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-sm font-bold text-white">Fingerprint Login</h4>
                    <p className="text-xs text-[#e1e3e4]/50 mt-0.5">Unlock &amp; sign in with your fingerprint</p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={bioBusy || !bioSupported}
                  onClick={() => handleToggleBiometric('login')}
                  className={`relative w-12 h-6 rounded-full transition-colors shrink-0 ${
                    bioLoginOn ? 'bg-[#66df75]' : 'bg-white/15'
                  } ${!bioSupported ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
                  aria-label="Toggle Fingerprint Login"
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white shadow transform transition-transform ${
                      bioLoginOn ? 'translate-x-6' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              <div className="border-t border-white/5 pt-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0">
                    <Fingerprint size={18} />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-sm font-bold text-white">Fingerprint Purchases</h4>
                    <p className="text-xs text-[#e1e3e4]/50 mt-0.5">Authorize airtime, data &amp; bill payments</p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={bioBusy || !bioSupported}
                  onClick={() => handleToggleBiometric('purchase')}
                  className={`relative w-12 h-6 rounded-full transition-colors shrink-0 ${
                    bioPurchaseOn ? 'bg-[#66df75]' : 'bg-white/15'
                  } ${!bioSupported ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
                  aria-label="Toggle Fingerprint Purchases"
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white shadow transform transition-transform ${
                      bioPurchaseOn ? 'translate-x-6' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              {!bioSupported && (
                <p className="text-[11px] text-[#e1e3e4]/50">
                  Biometric sensor not detected in this browser. Open on a fingerprint-enabled phone or installed app to enable.
                </p>
              )}

              {bioPinPromptTarget && (
                <form onSubmit={handleConfirmEnableBiometric} className="pt-3 border-t border-white/10 space-y-2.5">
                  <p className="text-xs font-bold text-white">
                    Enter your 4-digit Transaction PIN to enable Fingerprint {bioPinPromptTarget === 'login' ? 'Login' : 'Purchases'}:
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      value={bioPinInput}
                      onChange={(e) => setBioPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="4-digit PIN"
                      className="flex-1 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-sm font-mono tracking-widest"
                    />
                    <button
                      type="submit"
                      disabled={bioBusy || bioPinInput.length !== 4}
                      className="px-4 py-2 rounded-xl bg-[#66df75] text-[#111415] text-xs font-black uppercase tracking-wider disabled:opacity-50"
                    >
                      {bioBusy ? '...' : 'Verify'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setBioPinPromptTarget(null); setBioPinInput(''); }}
                      className="px-3 py-2 rounded-xl bg-white/5 text-xs font-bold text-[#e1e3e4]/70"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {bioFeedback && (
                <p className={`text-xs font-bold ${bioFeedback.type === 'ok' ? 'text-[#66df75]' : 'text-red-400'}`}>
                  {bioFeedback.text}
                </p>
              )}
            </div>
          </SettingsGroup>
        )}

        {/* Settings Groups */}
        <SettingsGroup title="Account settings">
          <SettingsItem
            icon={Lock}
            title="Transaction PIN"
            subtitle="Reset or change your 4-digit PIN"
            bg="bg-orange-500/10" color="text-orange-400"
            onClick={() => setCurrentView('pin')}
          />
          <SettingsItem
            icon={Shield}
            title="Security & Password"
            subtitle="Change your login password"
            bg="bg-purple-500/10" color="text-purple-400"
            isLast={true}
            onClick={() => setCurrentView('password')}
          />
        </SettingsGroup>

        {isReseller && (
          <SettingsGroup title="Business & Rates">
            <SettingsItem
              icon={Award}
              title="Reseller Account Status"
              subtitle="Active — Lifetime Access"
              bg="bg-yellow-500/10" color="text-yellow-400"
              isLast={true}
            />
          </SettingsGroup>
        )}

        <SettingsGroup title="Helpdesk & Support">
          <SettingsItem
            icon={MessageCircle}
            title="WhatsApp Support"
            subtitle="Chat with us directly on WhatsApp"
            bg="bg-emerald-500/10" color="text-emerald-400"
            isLast={true}
            onClick={() => {
              const num = bootstrap?.mirror?.support?.whatsapp || appConfig?.whatsapp || '2349031384954';
              window.open(`https://wa.me/${num.replace(/[^0-9]/g, '')}`, '_blank');
            }}
          />
        </SettingsGroup>

        <SettingsGroup title="Legal">
          <SettingsItem
            icon={Shield}
            title="Privacy Policy"
            subtitle="How we collect and use your data"
            bg="bg-emerald-500/10" color="text-emerald-400"
            onClick={() => setCurrentView('privacy')}
          />
          <SettingsItem
            icon={FileText}
            title="Terms of Service"
            subtitle="Rules and guidelines for using SaukiGlobal"
            bg="bg-blue-500/10" color="text-blue-400"
            isLast={true}
            onClick={() => setCurrentView('terms')}
          />
        </SettingsGroup>

        <SettingsGroup title="Danger Zone">
          <SettingsItem
            icon={Trash2}
            title="Delete Account"
            subtitle="Permanently remove your account and data"
            bg="bg-red-500/10" color="text-red-400"
            isLast={true}
            onClick={() => setCurrentView('delete')}
          />
        </SettingsGroup>

        {/* Developer / Debug Info */}
        {!import.meta.env.PROD && localStorage.getItem('saukiglobal_fcm_token') && (
          <SettingsGroup title="Developer / Debug Info">
            <div className="p-4 text-xs font-mono break-all select-all text-white/50 bg-black/35 rounded-2xl border border-white/5 space-y-2">
              <div className="text-[9px] font-black uppercase text-[#66df75] tracking-widest">FCM Device Token</div>
              <div className="text-[10px] select-all leading-normal text-white/70">{localStorage.getItem('saukiglobal_fcm_token')}</div>
              <button 
                onClick={() => {
                  const token = localStorage.getItem('saukiglobal_fcm_token') || '';
                  if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(token).then(() => alert('FCM Token copied to clipboard!'));
                  } else {
                    const textArea = document.createElement("textarea");
                    textArea.value = token;
                    document.body.appendChild(textArea);
                    textArea.select();
                    document.execCommand('copy');
                    document.body.removeChild(textArea);
                    alert('FCM Token copied to clipboard!');
                  }
                }}
                className="text-[10px] text-[#66df75] hover:text-[#52c860] active:scale-95 transition-all underline uppercase tracking-widest font-black pt-1 block"
              >
                Copy Token
              </button>
            </div>
          </SettingsGroup>
        )}

        {/* Logout Button */}
        <button
          onClick={() => {
            logout();
            onLogout();
          }}
          className="w-full bg-red-950/10 hover:bg-red-950/20 text-red-400 hover:text-red-300 font-bold py-4 rounded-2xl flex items-center justify-center gap-2 border border-red-500/10 transition-all active:scale-95 mb-8"
        >
          <LogOut size={18} />
          <span className="uppercase font-black text-xs tracking-wider">Secure Logout</span>
        </button>

        <DeveloperAttribution className="mt-4 mb-8" />
      </div>
    </div>
  );
}
