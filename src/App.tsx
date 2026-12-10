import React, { useState, useEffect } from 'react';
import DeveloperAttribution from './components/DeveloperAttribution';
import LandingPage from './components/LandingPage';
import AuthPage from './components/AuthPage';
import { api } from './services/api';
import ProfileSettings from './components/ProfileSettings';
import Notifications from './components/Notifications';
import UserDashboard from './components/UserDashboard';
import PricingList from './components/PricingList';
import HelpSupport from './components/HelpSupport';
import BuyAirtime from './components/BuyAirtime';
import TransactionHistory from './components/TransactionHistory';
import ExamPins from './components/ExamPins';
import FundWallet from './components/FundWallet';
import BuyData from './components/BuyData';
import WalletTransfer from './components/WalletTransfer';
import CableTV from './components/CableTV';
import ElectricityBill from './components/ElectricityBill';
import NINPrint from './components/NINPrint';
import RequestedServices from './components/RequestedServices';
import AlphaTopup from './components/AlphaTopup';
import KiraniService from './components/KiraniService';
import SmileServices from './components/SmileServices';
import AirtimeToCash from './components/AirtimeToCash';
import ESimServices from './components/ESimServices';
import CACRegistration from './components/CACRegistration';
import IntlTopup from './components/IntlTopup';
import RatelCall from './components/RatelCall';
import PrivacyTerms from './components/PrivacyTerms';
import ResellerUpgrade from './components/ResellerUpgrade';
import ReferralsHub from './components/ReferralsHub';
import InAppBannerModal, { AppBannersData, normalizeBannerData } from './components/InAppBannerModal';
import { NavigationProvider, useNavigation } from './context/NavigationContext';
import { isWebPortal, consumePostAuthView } from './services/webRouting';

const CURRENT_APP_VERSION = '1.0.12';

function AppContent() {
  const { currentView, navigateTo, goBack } = useNavigation();
  const [isInitializing, setIsInitializing] = useState(true);
  const [appConfig, setAppConfig] = useState<any>(null);
  const [appBanners, setAppBanners] = useState<AppBannersData | null>(null);

  useEffect(() => {
    setIsInitializing(false);
  }, []);

  useEffect(() => {
    if (currentView !== 'landing' && currentView !== 'login' && currentView !== 'signup' && !isInitializing) {
      import('./services/pushNotifications').then(({ initPushNotifications }) => {
        initPushNotifications(navigateTo);
      });
    }
  }, [currentView, isInitializing, navigateTo]);

  useEffect(() => {
    const fetchConfigAndBanners = async () => {
      // 1. Fetch banners from dedicated endpoint
      try {
        const bannerRes = await api.getAppBanners();
        if (bannerRes.success && bannerRes.data) {
          const normalized = normalizeBannerData(bannerRes.data);
          if (normalized) {
            setAppBanners(normalized);
          }
        }
      } catch (err) {
        console.warn('Dedicated banner fetch error, falling back to config', err);
      }

      // 2. Fetch app config
      try {
        const res = await api.getAppConfig();
        if (res.success && res.data) {
          setAppConfig(res.data);
          if (res.data.banners || res.data.popup_banner || res.data.announcement || res.data.popup) {
            const configBanners = normalizeBannerData(res.data.banners || res.data);
            if (configBanners) {
              setAppBanners(prev => prev || configBanners);
            }
          }
        }
      } catch (err) {
        console.error('Failed to fetch app config', err);
      }
    };

    if (currentView !== 'landing' && currentView !== 'login' && currentView !== 'signup' && !isInitializing) {
      fetchConfigAndBanners();
    }
  }, [currentView, isInitializing]);

  if (isInitializing) {
    return (
      <div className="min-h-screen bg-[#111415] flex flex-col items-center justify-between py-12 px-6">
        <div className="h-6"></div>
        <div className="flex flex-col items-center gap-6">
          <img src="/saukilogo.png" alt="SaukiGlobal Logo" className="w-20 h-20 object-contain animate-pulse drop-shadow-[0_0_20px_rgba(102,223,117,0.3)]" />
          <div className="w-8 h-8 border-4 border-[#66df75] border-t-transparent rounded-full animate-spin"></div>
        </div>
        <DeveloperAttribution />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#111415] selection:bg-[#66df75] selection:text-[#111415]">
      {currentView === 'landing' && (
        <LandingPage
          onGetStarted={() => navigateTo('signup')}
          onSignIn={() => navigateTo('login')}
          onPrivacy={() => navigateTo('privacy')}
          onTerms={() => navigateTo('terms')}
        />
      )}

      {(currentView === 'login' || currentView === 'signup') && (
        <AuthPage
          initialMode={currentView === 'login' ? 'login' : 'signup'}
          onBack={() => goBack()}
          onSuccess={() => {
            navigateTo('dashboard', { resetStack: true });
            // Web: continue to the dashboard page the user originally requested (e.g. /app/airtime)
            const pendingView = isWebPortal() ? consumePostAuthView() : null;
            if (pendingView) {
              navigateTo(pendingView);
            }
          }}
        />
      )}

      {currentView === 'dashboard' && (
        <UserDashboard onNavigate={navigateTo} />
      )}

      {currentView === 'profile' && (
        <ProfileSettings
          appConfig={appConfig}
          onBack={() => goBack()}
          onLogout={() => {
            localStorage.removeItem('saukiglobal_api_key');
            if (isWebPortal()) {
              // Web: end the PHP session too, then return to the website landing page
              api.endWebSession().finally(() => navigateTo('landing', { resetStack: true }));
              return;
            }
            navigateTo('landing', { resetStack: true });
          }}
          onViewPricing={() => navigateTo('pricing')}
          onViewSupport={() => navigateTo('support')}
          onNavigate={navigateTo}
        />
      )}

      {currentView === 'reseller-upgrade' && (
        <ResellerUpgrade onBack={() => goBack()} />
      )}

      {currentView === 'referrals' && (
        <ReferralsHub onBack={() => goBack()} />
      )}

      {currentView === 'notifications' && (
        <Notifications
          onBack={() => goBack()}
        />
      )}

      {currentView === 'pricing' && (
        <PricingList
          onBack={() => goBack()}
        />
      )}

      {currentView === 'support' && (
        <HelpSupport
          onBack={() => goBack()}
        />
      )}

      {currentView === 'airtime' && (
        <BuyAirtime
          onBack={() => goBack()}
        />
      )}

      {currentView === 'history' && (
        <TransactionHistory
          onBack={() => goBack()}
        />
      )}

      {currentView === 'exams' && (
        <ExamPins
          onBack={() => goBack()}
          onFund={() => navigateTo('fund')}
        />
      )}

      {currentView === 'fund' && (
        <FundWallet
          onBack={() => goBack()}
        />
      )}

      {currentView === 'data' && (
        <BuyData
          onBack={() => goBack()}
          onFund={() => navigateTo('fund')}
        />
      )}

      {currentView === 'transfer' && (
        <WalletTransfer
          onBack={() => goBack()}
        />
      )}

      {currentView === 'alpha' && (
        <AlphaTopup
          onBack={() => goBack()}
        />
      )}

      {currentView === 'kirani' && (
        <KiraniService
          onBack={() => goBack()}
        />
      )}

      {currentView === 'smile' && (
        <SmileServices
          onBack={() => goBack()}
        />
      )}

      {currentView === 'a2c' && (
        <AirtimeToCash
          onBack={() => goBack()}
        />
      )}

      {currentView === 'cable' && (
        <CableTV
          onBack={() => goBack()}
        />
      )}

      {currentView === 'electricity' && (
        <ElectricityBill
          onBack={() => goBack()}
        />
      )}

      {currentView === 'nin' && (
        <NINPrint
          onBack={() => goBack()}
        />
      )}

      {currentView === 'requests' && (
        <RequestedServices
          onBack={() => goBack()}
        />
      )}

      {currentView === 'esim' && (
        <ESimServices
          onBack={() => goBack()}
        />
      )}

      {currentView === 'cac' && (
        <CACRegistration
          onBack={() => goBack()}
        />
      )}

      {currentView === 'intl' && (
        <IntlTopup
          onBack={() => goBack()}
        />
      )}

      {currentView === 'ratel' && (
        <RatelCall
          onBack={() => goBack()}
        />
      )}

      {currentView === 'privacy' && (
        <PrivacyTerms
          mode="privacy"
          onBack={() => goBack()}
        />
      )}

      {currentView === 'terms' && (
        <PrivacyTerms
          mode="terms"
          onBack={() => goBack()}
        />
      )}

      {/* In-App Popup Announcements & Force Update Modal */}
      {currentView !== 'landing' && currentView !== 'login' && currentView !== 'signup' && (
        <InAppBannerModal
          banners={appBanners}
          currentAppVersion={CURRENT_APP_VERSION}
          onNavigate={navigateTo}
        />
      )}

      {/* Floating WhatsApp Support Button */}
      {currentView !== 'landing' && currentView !== 'login' && currentView !== 'signup' && (
        <button
          onClick={() => {
            const whatsappNumber = appConfig?.whatsapp || '2349031384954';
            const cleanWhatsappNumber = whatsappNumber.replace(/[^0-9]/g, '');
            window.open(`https://wa.me/${cleanWhatsappNumber}`, '_blank');
          }}
          className={`fixed ${
            currentView === 'dashboard' ? 'bottom-[5.75rem]' : 'bottom-5'
          } right-4 w-11 h-11 bg-[#25D366] text-white rounded-full flex items-center justify-center shadow-lg shadow-[#25D366]/25 hover:scale-105 active:scale-95 transition-all z-40 hover:bg-[#20ba56] cursor-pointer`}
          title="Chat with WhatsApp Support"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12.012 2c-5.506 0-9.989 4.478-9.99 9.984a9.96 9.96 0 0 0 1.333 4.993L2 22l5.13-1.347a9.96 9.96 0 0 0 4.88 1.272h.005c5.505 0 9.99-4.478 9.99-9.985 0-2.667-1.037-5.176-2.924-7.062C17.194 3.037 14.683 2 12.012 2zm5.72 14.106c-.252.712-1.461 1.306-2.01 1.392-.5.077-1.15.142-3.32-.727-2.775-1.112-4.545-3.957-4.684-4.144-.139-.187-1.127-1.503-1.127-2.868 0-1.366.711-2.034.966-2.304.254-.27.55-.337.734-.337.184 0 .368.002.527.009.167.008.39-.063.612.48.227.556.776 1.905.843 2.043.067.137.112.298.02.482-.09.186-.137.3-.272.464-.136.163-.284.364-.407.49-.138.14-.28.293-.12.571.16.278.71 1.173 1.523 1.9.998.892 1.84 1.168 2.099 1.277.26.11.411.092.565-.083.153-.175.656-.764.832-1.026.175-.262.35-.22.589-.13.24.088 1.523.719 1.787.85.263.13.439.197.503.31.064.11.064.643-.188 1.355z"/>
          </svg>
        </button>
      )}
    </div>
  );
}

export default function App() {
  return (
    <NavigationProvider>
      <AppContent />
    </NavigationProvider>
  );
}
