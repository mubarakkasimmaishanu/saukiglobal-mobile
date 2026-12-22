import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, APP_MIRROR_KEY } from '../services/api';
import { isWebPortal } from '../services/webRouting';

const CACHE_KEY = `sg_app_bootstrap_v1_${APP_MIRROR_KEY}`;

export interface MirrorServiceItem {
  service_key: string;
  category_id: number;
  category_slug?: string;
  category_name?: string;
  display_name: string;
  subtitle: string;
  icon: string;
  badge: string | null;
  route_key: string;
  sort_order: number;
  is_enabled: boolean;
  maintenance_message: string;
  min_amount: number;
  max_amount: number;
  fee_type: 'none' | 'flat' | 'percent';
  fee_value: number;
}

export interface MirrorCategoryItem {
  id: number;
  slug: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  sort_order: number;
  services: MirrorServiceItem[];
}

export interface MirrorGatewayItem {
  gateway_code: string;
  display_name: string;
  subtitle: string;
  icon: string;
  gateway_type: 'dva' | 'checkout' | 'both' | 'manual';
  supports_dva: boolean;
  supports_checkout: boolean;
  requires_kyc: boolean;
  kyc_fields: string[];
  fee_type: 'none' | 'flat' | 'percent';
  fee_value: number;
  min_amount: number;
  max_amount: number;
  sort_order: number;
  is_default_dva: boolean;
  public_instructions: string;
}

export interface AppBootstrapData {
  config_version: string;
  mirror: {
    mirror_key: string;
    app_name: string;
    tagline: string;
    package_id: string;
    domain: string;
    is_active: boolean;
    branding: {
      logo_url: string;
      primary_color: string;
      default_theme: 'dark_emerald' | 'white_liquid_glass';
      allow_theme_switch: boolean;
    };
    features: {
      show_whatsapp_fab: boolean;
      show_reseller_banner: boolean;
      show_referrals: boolean;
      show_cashback: boolean;
      enable_manual_funding: boolean;
      enable_biometrics: boolean;
      show_category_tabs: boolean;
      maintenance_mode: boolean;
      maintenance_message: string;
    };
    support: {
      whatsapp: string;
      phone: string;
      email: string;
      website: string;
      telegram: string;
      referral_base_url: string;
      privacy_url: string;
      terms_url: string;
    };
    manual_bank: {
      bank_name: string;
      account_number: string;
      account_name: string;
      note: string;
    };
    version: {
      min_version: string;
      latest_version: string;
      is_mandatory: boolean;
      update_url: string;
    };
  };
  catalog: {
    catalog_version: string;
    platform: string;
    categories: MirrorCategoryItem[];
    services: MirrorServiceItem[];
  };
  gateways: MirrorGatewayItem[];
  active_dva: MirrorGatewayItem | null;
  funding_methods?: {
    auto_account: boolean;
    online_pay: boolean;
    manual_transfer: boolean;
  };
  banners: any;
}

interface AppMirrorContextValue {
  bootstrap: AppBootstrapData | null;
  loading: boolean;
  refreshBootstrap: () => Promise<void>;
  getServiceMeta: (serviceKey: string) => MirrorServiceItem | undefined;
  isFeatureEnabled: (flag: keyof AppBootstrapData['mirror']['features'], fallback?: boolean) => boolean;
}

const AppMirrorContext = createContext<AppMirrorContextValue>({
  bootstrap: null,
  loading: false,
  refreshBootstrap: async () => {},
  getServiceMeta: () => undefined,
  isFeatureEnabled: (_flag, fallback = true) => fallback,
});

export const AppMirrorProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [bootstrap, setBootstrap] = useState<AppBootstrapData | null>(() => {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      return raw ? (JSON.parse(raw) as AppBootstrapData) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState<boolean>(false);

  const refreshBootstrap = useCallback(async () => {
    setLoading(true);
    try {
      const platform = isWebPortal() ? 'web' : 'mobile';
      const res = await api.getAppBootstrap(platform);
      if (res?.success && res.data && res.data.mirror) {
        setBootstrap(res.data as AppBootstrapData);
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify(res.data));
        } catch {
          // ignore storage quota errors
        }
      }
    } catch {
      // Offline resilient: keep cached snapshot
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshBootstrap();
  }, [refreshBootstrap]);

  const getServiceMeta = useCallback(
    (serviceKey: string): MirrorServiceItem | undefined => {
      const key = serviceKey.toLowerCase();
      return bootstrap?.catalog?.services?.find(
        (s) => s.service_key.toLowerCase() === key || (s.route_key || '').toLowerCase() === key
      );
    },
    [bootstrap]
  );

  const isFeatureEnabled = useCallback(
    (flag: keyof AppBootstrapData['mirror']['features'], fallback = true): boolean => {
      const val = bootstrap?.mirror?.features?.[flag];
      return typeof val === 'boolean' ? val : fallback;
    },
    [bootstrap]
  );

  return (
    <AppMirrorContext.Provider value={{ bootstrap, loading, refreshBootstrap, getServiceMeta, isFeatureEnabled }}>
      {children}
    </AppMirrorContext.Provider>
  );
};

export const useAppMirror = () => useContext(AppMirrorContext);
