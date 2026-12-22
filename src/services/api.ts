import { User, Transaction } from '../types';
import { isWebPortal, getWebPrefix } from './webRouting';

// SaukiGlobal Unified API Configuration
// Web portal build (served from saukiglobal.com/webapp): talk to the same-origin API,
// exactly like the eData web portal. Native/dev builds use the configured API host.
const envBaseUrl = isWebPortal() && !import.meta.env.DEV
  ? `${window.location.origin}${getWebPrefix()}/api/v1/`
  : (import.meta.env.VITE_API_BASE_URL || 'https://www.saukiglobal.com/api/v1/');
const BASE_URL = envBaseUrl.replace(/\/+$/, '') + '/';
const API_KEY_KEY = 'saukiglobal_api_key';
export const APP_MIRROR_KEY = (import.meta.env.VITE_APP_MIRROR || 'default').trim() || 'default';

// Single-use in-memory biometric purchase proof (attached once to the next services.php POST, then cleared)
let pendingBiometricProof: { challenge: string; device_id: string; proof: string } | null = null;
export function setPendingBiometricProof(proof: { challenge: string; device_id: string; proof: string } | null) {
  pendingBiometricProof = proof;
}

// Helper to get API Key
const getApiKey = () => localStorage.getItem(API_KEY_KEY) || '';

interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data: T;
  status: 'success' | 'failed' | 'processing' | boolean;
}

/**
 * Core Request Wrapper for SaukiGlobal API
 */
async function request<T>(endpoint: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
  const apiKey = getApiKey();
  
  const isFinancialPost =
    options.method === 'POST' &&
    (endpoint.startsWith('services.php') || endpoint.startsWith('fund.php'));

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Authorization': apiKey ? `Bearer ${apiKey}` : '',
    'sApiKey': apiKey,
    'X-App-Mirror': APP_MIRROR_KEY,
    ...(options.headers as Record<string, string> | undefined),
  };

  if (isFinancialPost && !headers['Idempotency-Key'] && !headers['idempotency-key']) {
    const rand = (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    headers['Idempotency-Key'] = `sg-${rand}`;
  }

  let finalOptions = { ...options };
  if (options.method === 'POST' && typeof options.body === 'string' && endpoint.startsWith('services.php')) {
    try {
      const parsedBody = JSON.parse(options.body);
      const pm = localStorage.getItem('selected_payment_method');
      if (pm) {
        parsedBody.payment_method = pm;
      }
      if (pendingBiometricProof) {
        parsedBody.biometric_proof = pendingBiometricProof;
        pendingBiometricProof = null; // Consume immediately (single-use)
      }
      finalOptions.body = JSON.stringify(parsedBody);
    } catch (e) {
      // Ignore parse errors
    }
  }

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    ...finalOptions,
    headers,
  });

  // Handle global auth failure
  if (response.status === 401) {
    localStorage.removeItem(API_KEY_KEY);
  }

  // Safely guard against Cloudflare edge HTML responses (403 Bot Challenge, 429 WAF, 502/504 Gateway errors)
  const rawText = await response.text();
  let data: any;
  try {
    data = rawText ? JSON.parse(rawText) : {};
  } catch {
    const cfMitigated = response.headers.get('cf-mitigated') || '';
    const isCfChallenge =
      cfMitigated.toLowerCase().includes('challenge') ||
      rawText.includes('cf-browser-verification') ||
      rawText.includes('Just a moment...');
    const friendlyMessage = isCfChallenge
      ? 'Security firewall challenged this request. Please retry on a stable connection.'
      : response.status === 429
      ? 'Too many requests. Please wait a moment and try again.'
      : response.status >= 500
      ? 'Server is temporarily busy. Please try again in a few seconds.'
      : 'Unexpected network response. Please check your connection and retry.';
    return {
      success: false,
      status: 'failed',
      message: friendlyMessage,
      data: null as unknown as T,
    };
  }

  // Normalize backend 'status' boolean/string to 'success' boolean
  if (typeof data.status === 'boolean') {
    data.success = data.status;
  } else if (data.status === 'success') {
    data.success = true;
  } else if (data.status === 'failed') {
    data.success = false;
  } else if (data.status === 'processing') {
    data.success = true;
  } else {
    data.success = !!data.status;
  }

  return data as ApiResponse<T>;
}

/**
 * Atomic Polling for "processing" transactions
 */
async function pollTransaction(ref: string, maxAttempts = 10): Promise<ApiResponse> {
  let attempts = 0;
  while (attempts < maxAttempts) {
    const res = await request(`verify.php?reference=${ref}`);
    if (res.status !== 'processing' && (res as any).data?.status !== 'processing' && (res as any).data?.status !== 'Pending') {
      return res;
    }
    attempts++;
    await new Promise(r => setTimeout(r, 3000)); // Poll every 3 seconds
  }
  return { success: false, message: 'Transaction timeout', data: {}, status: 'failed' };
}

export const api = {
  // Auth
  login: async (email: string, password: string): Promise<User> => {
    const res = await request<{ token: string, user: User }>('auth.php?action=login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });

    if (!res.success) {
      throw new Error(res.message);
    }
    
    // Store API Key for future authenticated requests
    localStorage.setItem(API_KEY_KEY, res.data.token);
    return res.data.user;
  },

  register: async (
    name: string,
    email: string,
    phone: string,
    password: string,
    transactionPin: string,
    referralCode?: string,
    kycType?: string,
    bvn?: string,
    nin?: string
  ): Promise<User> => {
    const res = await request<{ token: string, user: User }>('auth.php?action=register', {
      method: 'POST',
      body: JSON.stringify({
        name,
        email,
        phone,
        password,
        transaction_pin: transactionPin,
        referral_code: referralCode || '',
        kyc_type: kycType || 'none',
        bvn: bvn || '',
        nin: nin || ''
      })
    });

    if (!res.success) {
      throw new Error(res.message);
    }

    localStorage.setItem(API_KEY_KEY, res.data.token);
    return res.data.user;
  },
  
  logout: () => {
    localStorage.removeItem(API_KEY_KEY);
  },

  /** Web portal only: also end the shared PHP web session (used by the landing page/legacy pages). */
  endWebSession: async (): Promise<void> => {
    try {
      await fetch(`${BASE_URL}auth.php?action=logout`, { credentials: 'same-origin' });
    } catch {
      // Ignore network errors; local token is already cleared
    }
  },

  // Forgot Password Flow
  forgotPassword: async (email: string): Promise<ApiResponse> => {
    return request('auth.php?action=forgot_password', {
      method: 'POST',
      body: JSON.stringify({ email })
    });
  },

  verifyResetCode: async (email: string, code: string): Promise<ApiResponse> => {
    return request('auth.php?action=verify_reset_code', {
      method: 'POST',
      body: JSON.stringify({ email, code })
    });
  },

  resetPassword: async (email: string, code: string, password: string): Promise<ApiResponse> => {
    return request('auth.php?action=reset_password', {
      method: 'POST',
      body: JSON.stringify({ email, code, password })
    });
  },

  // Dashboard Stats & Real-time Info
  getDashboardStats: async (): Promise<ApiResponse> => {
    return request('services.php?action=getDashboardStats', {
      method: 'POST'
    });
  },

  getAppConfig: async (): Promise<ApiResponse> => {
    return request('services.php?action=getAppConfig', {
      method: 'POST'
    });
  },

  getAppBanners: async (): Promise<ApiResponse> => {
    try {
      const res = await request('services.php?action=getAppBanners', {
        method: 'POST'
      });
      if (res.success && res.data) return res;
    } catch (e) {
      // try fallback
    }
    try {
      const res = await request('banners.php', {
        method: 'GET'
      });
      if (res.success && res.data) return res;
    } catch (e) {
      // fallback
    }
    return request('services.php?action=getAppBanners', {
      method: 'GET'
    });
  },

  saveAppBanners: async (banners: any): Promise<ApiResponse> => {
    return request('services.php?action=saveAppBanners', {
      method: 'POST',
      body: JSON.stringify({ banners })
    });
  },

  getVirtualAccounts: async (): Promise<ApiResponse> => {
    return request('services.php?action=getVirtualAccounts', {
      method: 'POST'
    });
  },

  createVirtualAccount: async (bvn: string, nin: string, provider?: string): Promise<ApiResponse> => {
    const payload: Record<string, string> = { bvn, nin };
    if (provider) payload.provider = provider;
    return request('services.php?action=createVirtualAccount', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  // Dynamic Lookups
  getAirtimeNetworks: async (): Promise<ApiResponse> => {
    return request('services.php?action=getAirtimeNetworks', {
      method: 'POST'
    });
  },

  getDataPlanTypes: async (networkId: number | string): Promise<ApiResponse> => {
    return request('services.php?action=getDataPlanTypes', {
      method: 'POST',
      body: JSON.stringify({ network_id: Number(networkId) })
    });
  },

  getDataPlans: async (networkId: number | string, planType?: string): Promise<ApiResponse> => {
    const netVal = isNaN(Number(networkId)) ? networkId : Number(networkId);
      const payload: Record<string, any> = { network_id: netVal, network: netVal };
    if (planType) {
      payload.plan_type = planType;
      payload.type = planType;
    }
    return request('services.php?action=getDataPlans', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  getCableProviders: async (): Promise<ApiResponse> => {
    return request('services.php?action=getCableProviders', {
      method: 'POST'
    });
  },

  getCablePlans: async (providerId: string): Promise<ApiResponse> => {
    return request('services.php?action=getCablePlans', {
      method: 'POST',
      body: JSON.stringify({ provider_id: providerId })
    });
  },

  verifyCable: async (provider: string, smartcardNumber: string): Promise<ApiResponse> => {
    return request('services.php?action=verifyCable', {
      method: 'POST',
      body: JSON.stringify({
        provider,
        smartcard_number: smartcardNumber,
        iuc_number: smartcardNumber,
        customer_id: smartcardNumber
      })
    });
  },

  getElectricityProviders: async (): Promise<ApiResponse> => {
    try {
      const res = await request('electricity.php', {
        method: 'GET'
      });
      if (res.success && Array.isArray(res.data)) {
        return res;
      }
    } catch (err) {
      // Fallback to services.php
    }
    return request('services.php?action=getElectricityProviders', {
      method: 'POST'
    });
  },

  getExamProviders: async (): Promise<ApiResponse> => {
    return request('services.php?action=getExamProviders', {
      method: 'POST'
    });
  },

  getSmilePlans: async (): Promise<ApiResponse> => {
    return request('services.php?action=getSmilePlans', {
      method: 'POST'
    });
  },

  getKiraniPlans: async (): Promise<ApiResponse> => {
    return request('services.php?action=getKiraniPlans', {
      method: 'POST'
    });
  },

  getKiraniClientBalance: async (phone: string): Promise<ApiResponse> => {
    return request('services.php?action=getKiraniClientBalance', {
      method: 'POST',
      body: JSON.stringify({ phone })
    });
  },

  getAlphaPlans: async (): Promise<ApiResponse> => {
    return request('services.php?action=getAlphaPlans', {
      method: 'POST'
    });
  },

  // Financial VTU Dispatching (Appended Query Parameter Routing)
  buyAirtime: async (network: number | string, amount: number, phone: string, pin: string) => {
    const res = await request('services.php?type=airtime', {
      method: 'POST',
      body: JSON.stringify({
        network: isNaN(Number(network)) ? network : Number(network),
        amount,
        phone,
        networktype: 'VTU',
        pin
      })
    });

    if (res.status === 'processing' && (res.data as any)?.reference) {
      return await pollTransaction((res.data as any).reference);
    }
    return res;
  },

  buyData: async (network: number | string, plan: number | string, phone: string, pin: string) => {
    const res = await request('services.php?type=data', {
      method: 'POST',
      body: JSON.stringify({
        network: isNaN(Number(network)) ? network : Number(network),
        plan: isNaN(Number(plan)) ? plan : Number(plan),
        phone,
        pin
      })
    });

    if (res.status === 'processing' && (res.data as any)?.reference) {
      return await pollTransaction((res.data as any).reference);
    }
    return res;
  },

  payCable: async (provider: string, customerId: string, plan: string, pin: string, amount = 0) => {
    const res = await request('services.php?type=bills', {
      method: 'POST',
      body: JSON.stringify({
        type: 'cable',
        provider,
        customer_id: customerId,
        amount,
        plan,
        pin
      })
    });

    if (res.status === 'processing' && (res.data as any)?.reference) {
      return await pollTransaction((res.data as any).reference);
    }
    return res;
  },

  verifyMeter: async (meterNumber: string, provider: string, meterType = 'prepaid'): Promise<ApiResponse> => {
    try {
      const res = await request('electricity.php?action=verify', {
        method: 'POST',
        body: JSON.stringify({
          meter_number: meterNumber,
          provider,
          meter_type: meterType
        })
      });
      if (res.success && res.data) {
        return res;
      }
    } catch (err) {
      // Fallback
    }
    return request('services.php?action=verifyMeter', {
      method: 'POST',
      body: JSON.stringify({
        meter_number: meterNumber,
        provider,
        meter_type: meterType
      })
    });
  },

  payElectricity: async (provider: string, customerId: string, amount: number, pin: string, meterType = 'prepaid') => {
    let res: ApiResponse;
    try {
      res = await request('electricity.php?action=purchase', {
        method: 'POST',
        body: JSON.stringify({
          provider,
          customer_id: customerId,
          meter_type: meterType,
          amount,
          pin
        })
      });
      if (!res.success && res.message && (res.message.includes('404') || res.message.includes('Endpoint'))) {
        throw new Error(res.message);
      }
    } catch (err) {
      res = await request('services.php?type=bills', {
        method: 'POST',
        body: JSON.stringify({
          type: 'electricity',
          provider,
          customer_id: customerId,
          meter_type: meterType,
          amount,
          pin
        })
      });
    }

    if (res.status === 'processing' && (res.data as any)?.reference) {
      return await pollTransaction((res.data as any).reference);
    }
    return res;
  },

  buyExamPin: async (provider: number | string, quantity: number, pin: string) => {
    const res = await request('services.php?type=exam', {
      method: 'POST',
      body: JSON.stringify({
        provider: isNaN(Number(provider)) ? provider : Number(provider),
        quantity,
        pin
      })
    });

    if (res.status === 'processing' && (res.data as any)?.reference) {
      return await pollTransaction((res.data as any).reference);
    }
    return res;
  },

  // Secure Wallet Funding (Online Payments)
  initializePayment: async (amount: number, gateway: string): Promise<ApiResponse> => {
    return request('fund.php', {
      method: 'POST',
      body: JSON.stringify({ amount, gateway })
    });
  },

  submitManualDeposit: async (
    reference: string,
    amount: number,
    senderName: string,
    senderBank: string,
    senderAccount: string,
    receiptBase64: string,
    receiptName: string
  ): Promise<ApiResponse> => {
    return request('fund.php?action=submit_manual', {
      method: 'POST',
      body: JSON.stringify({
        reference,
        amount,
        sender_name: senderName,
        sender_bank: senderBank,
        sender_account: senderAccount,
        receipt: receiptBase64,
        receipt_name: receiptName
      })
    });
  },

  // Unified Transaction History & Verification
  getTransactions: async (limit = 50, offset = 0, type?: string, status?: string): Promise<Transaction[]> => {
    const body: any = { limit, offset };
    if (type) body.type = type;
    if (status) body.status = status;

    const res = await request<Transaction[]>('services.php?action=getTransactions', {
      method: 'POST',
      body: JSON.stringify(body)
    });
    return res.data || [];
  },

  verifyTransaction: async (referenceId: string): Promise<ApiResponse> => {
    return request(`verify.php?reference=${referenceId}`, {
      method: 'GET'
    });
  },

  // Backwards compatibility/support for local or requested service logs
  addRequest: async (req: any) => {
    return request('services.php?action=add_request', {
      method: 'POST',
      body: JSON.stringify(req)
    });
  },

  getRequests: async (): Promise<any[]> => {
    const res = await request<any[]>('services.php?action=get_requests', {
      method: 'POST'
    });
    return res.data || [];
  },

  // performService for legacy features Compatibility
  performService: async (serviceData: any): Promise<ApiResponse> => {
    const { action, ...rest } = serviceData;
    const res = await request(`services.php?action=${action || 'perform'}`, {
      method: 'POST',
      body: JSON.stringify(rest)
    });

    if (res.status === 'processing' && (res.data as any)?.reference) {
      return await pollTransaction((res.data as any).reference);
    }

    return res;
  },

  // Alpha Topup Compatibility
  buyAlpha: async (phone: string, plan: number | string, pin: string) => {
    return api.performService({
      action: 'alpha',
      phone,
      plan: Number(plan),
      pin
    });
  },

  // Kirani Service Compatibility
  buyKirani: async (phone: string, plan: number | string, pin: string) => {
    return api.performService({
      action: 'kirani',
      phone,
      plan: Number(plan),
      pin
    });
  },

  // Smile Services Compatibility
  buySmile: async (accountId: string, accountType: string, serviceType: string, plan: number | string, pin: string) => {
    return api.performService({
      action: 'smile',
      account_id: accountId,
      account_type: accountType,
      service_type: serviceType,
      plan: Number(plan),
      pin
    });
  },

  // Airtime to Cash Compatibility
  submitA2C: async (network: string, phone: string, amount: number) => {
    return api.performService({
      action: 'a2c',
      network,
      phone,
      amount
    });
  },

  // Add transaction Compatibility
  addTransaction: async (tx: any) => {
    return api.performService({
      action: 'transfer',
      ...tx
    });
  },

  // buyService helper Compatibility (CAC, ESim, IntlTopup)
  buyService: async (action: string, amount: number, details: any = {}) => {
    return api.performService({
      action,
      amount,
      ...details
    });
  },

  // Backwards compatibility for non-documented endpoints if requested
  changePassword: async (currentPassword: string, newPassword: string) => {
    return request('services.php?action=change_password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword })
    });
  },

  changePin: async (currentPin: string, newPin: string) => {
    return request('services.php?action=change_pin', {
      method: 'POST',
      body: JSON.stringify({ currentPin, newPin })
    });
  },

  forgotPin: async () => {
    return request('services.php?action=forgot_pin', {
      method: 'POST'
    });
  },

  updateUser: async (data: any) => {
    return request('services.php?action=update_profile', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  getUser: async (): Promise<User | null> => {
    // For compatibility with legacy components, map dashboard stats into User object
    const res = await api.getDashboardStats();
    if (res.success && res.data) {
      const stats = res.data;
      const cached = localStorage.getItem('saukiglobal_data');
      const cachedUser = cached ? JSON.parse(cached) : {};
      
      const balance = stats.wallet?.balance !== undefined ? Number(stats.wallet.balance) : (cachedUser.balance || 0);
      const commissionBalance = stats.wallet?.referral_commission !== undefined ? Number(stats.wallet.referral_commission) : (cachedUser.commissionBalance || 0);
      const cashback = stats.wallet?.cashback !== undefined ? Number(stats.wallet.cashback) : (cachedUser.cashback || 0);
      const phone = stats.user?.phone || stats.user?.referral_code || cachedUser.phone || cachedUser.referralCode || '';
      const referralCode = phone || cachedUser.referralCode || '';
      const totalReferrals = stats.user?.referrals_count ?? cachedUser.totalReferrals ?? 0;

      const userObj = {
        ...cachedUser,
        phone,
        referralCode,
        totalReferrals,
        balance,
        commissionBalance,
        cashback,
        isReseller: stats.tier === 'Reseller' || stats.tier === 'Reseller Pro',
        kycStatus: stats.kyc_status,
        tier: stats.tier
      } as User;

      localStorage.setItem('saukiglobal_data', JSON.stringify(userObj));
      return userObj;
    }
    return null;
  },

  getRatelPlans: async (): Promise<ApiResponse> => {
    try {
      const res = await request<any>('services.php?action=getRatelPlans', {
        method: 'POST'
      });
      if (res.success && res.data) {
        return res;
      }
    } catch (err) {
      console.warn("Failed to retrieve Ratel plans from backend, using fallback configuration.", err);
    }
    return {
      success: true,
      message: 'Ratel plans retrieved (Fallback)',
      status: 'success',
      data: {
        "10": { "plan_id": "8", "user_price": 100.00, "agent_price": 95.00, "vendor_price": 90.00, "buying_price": 80.00 },
        "20": { "plan_id": "9", "user_price": 200.00, "agent_price": 190.00, "vendor_price": 180.00, "buying_price": 160.00 },
        "30": { "plan_id": "10", "user_price": 300.00, "agent_price": 285.00, "vendor_price": 270.00, "buying_price": 240.00 },
        "60": { "plan_id": "11", "user_price": 600.00, "agent_price": 570.00, "vendor_price": 540.00, "buying_price": 480.00 }
      }
    };
  },

  buyRatel: async (phone: string, duration: number, network: string, pin: string): Promise<ApiResponse> => {
    const res = await request('services.php?type=ratel_call', {
      method: 'POST',
      body: JSON.stringify({
        phone,
        duration,
        network,
        pin
      })
    });

    if (res.status === 'processing' && (res.data as any)?.reference) {
      return await pollTransaction((res.data as any).reference);
    }
    return res;
  },

  getNotifications: async (): Promise<ApiResponse<{ count: number, notifications: any[] }>> => {
    return request('notifications.php?action=list', {
      method: 'GET'
    });
  },

  getUnreadNotificationsCount: async (): Promise<ApiResponse<{ unread_count: number }>> => {
    return request('notifications.php?action=unread_count', {
      method: 'GET'
    });
  },

  markNotificationAsRead: async (id: number): Promise<ApiResponse> => {
    return request('notifications.php?action=read', {
      method: 'POST',
      body: JSON.stringify({ id })
    });
  },

  markAllNotificationsAsRead: async (): Promise<ApiResponse> => {
    return request('notifications.php?action=read_all', {
      method: 'POST'
    });
  },

  updateFcmToken: async (fcmToken: string): Promise<ApiResponse> => {
    return request('notifications.php?action=update_fcm_token', {
      method: 'POST',
      body: JSON.stringify({ fcm_token: fcmToken })
    });
  },

  getKiraniAvailableDids: async (): Promise<ApiResponse> => {
    return request('services.php?action=getKiraniAvailableDids', {
      method: 'POST'
    });
  },

  getEsimStatuses: async (): Promise<ApiResponse> => {
    return request('services.php?action=getEsimStatuses', {
      method: 'POST'
    });
  },

  registerKiraniEsimClient: async (details: any): Promise<ApiResponse> => {
    return request('services.php?action=registerKiraniEsimClient', {
      method: 'POST',
      body: JSON.stringify(details)
    });
  },

  deleteAccount: async (password: string): Promise<ApiResponse> => {
    return request('services.php?action=delete_account', {
      method: 'POST',
      body: JSON.stringify({ password })
    });
  },

  getResellerInfo: async (): Promise<ApiResponse> => {
    return request('services.php?action=get_reseller_info', {
      method: 'POST'
    });
  },

  upgradeReseller: async (pin: string): Promise<ApiResponse> => {
    return request('services.php?action=upgrade_reseller', {
      method: 'POST',
      body: JSON.stringify({ pin, transaction_pin: pin })
    });
  },

  transferCommission: async (amount: number, pin?: string): Promise<ApiResponse> => {
    return request('services.php?action=transfer_commission', {
      method: 'POST',
      body: JSON.stringify({
        amount: Number(amount),
        pin: pin || ''
      })
    });
  },

  // Unified App Mirror Bootstrap (branding, features, categorized catalog, gateways, active_dva, manual_bank, support)
  getAppBootstrap: async (platform: 'mobile' | 'web' | 'all' = 'mobile'): Promise<ApiResponse> => {
    return request(`services.php?action=getAppBootstrap&mirror_key=${encodeURIComponent(APP_MIRROR_KEY)}&platform=${platform}`, {
      method: 'GET'
    });
  },

  // Server-Driven Service Catalog (Admin-editable service names, visibility & badges)
  getServiceCatalog: async (platform: 'mobile' | 'web' | 'all' = 'mobile'): Promise<ApiResponse> => {
    return request(`services.php?action=getServiceCatalog&platform=${platform}`, {
      method: 'GET'
    });
  },

  // Theme Config & Preference Sync (Dark Emerald Green <-> White Liquid Glass)
  getThemeConfig: async (): Promise<ApiResponse> => {
    return request('services.php?action=getThemeConfig', {
      method: 'GET'
    });
  },

  updateThemePreference: async (themePreference: 'dark_emerald' | 'white_liquid_glass'): Promise<ApiResponse> => {
    if (!getApiKey()) {
      return { success: true, message: 'Saved locally', data: { theme_preference: themePreference }, status: true };
    }
    return request('profile.php', {
      method: 'POST',
      body: JSON.stringify({ theme_preference: themePreference })
    });
  },

  // Biometric / Fingerprint Authentication (Login & Purchase Authorization)
  biometricEnroll: async (payload: {
    pin: string;
    device_id: string;
    credential_id: string;
    device_name: string;
    platform: string;
    enable_login: boolean;
    enable_purchase: boolean;
  }): Promise<ApiResponse> => {
    return request('auth.php?action=biometric_enroll', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  biometricSettings: async (payload: {
    biometric_login_enabled?: boolean;
    biometric_purchase_enabled?: boolean;
    pin?: string;
    revoke_all?: boolean;
  }): Promise<ApiResponse> => {
    return request('auth.php?action=biometric_settings', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  biometricChallenge: async (purpose: 'login' | 'purchase', deviceId: string, email?: string): Promise<ApiResponse> => {
    return request('auth.php?action=biometric_challenge', {
      method: 'POST',
      body: JSON.stringify({ purpose, device_id: deviceId, email })
    });
  },

  biometricLogin: async (email: string, deviceId: string, challenge: string, proof: string): Promise<User> => {
    const res = await request<{ token: string; user: any }>('auth.php?action=biometric_login', {
      method: 'POST',
      body: JSON.stringify({ email, device_id: deviceId, challenge, proof })
    });
    if (res.success && res.data?.token) {
      localStorage.setItem(API_KEY_KEY, res.data.token);
      const u = res.data.user;
      return {
        id: String(u.id || ''),
        name: u.name || '',
        firstName: u.firstName || (u.name ? u.name.split(' ')[0] : ''),
        lastName: u.lastName || '',
        email: u.email || email,
        phone: u.phone || '',
        balance: Number(u.wallet || 0),
        commissionBalance: Number(u.commissionBalance || 0),
        referralCode: u.referral_code || u.phone || '',
        tier: u.tier || 'Member',
        isReseller: (u.tier || '').toLowerCase().includes('reseller'),
        virtualAccounts: u.virtual_accounts || [],
      } as unknown as User;
    }
    throw new Error(res.message || 'Biometric login failed');
  }
};
