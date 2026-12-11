import React from 'react';
import {
  Wifi,
  Smartphone,
  Tv,
  Zap,
  GraduationCap,
  ArrowDownLeft,
  ArrowUpRight,
  Send,
  Briefcase,
  Gift,
  ShieldCheck,
  Repeat,
  Globe2,
  PhoneCall,
  Wallet,
  CreditCard,
  Check
} from 'lucide-react';

interface ServiceIconProps {
  type?: string;
  details?: string;
  network?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

// Official brand logos already bundled in public/icons/
const BRAND_LOGOS: Array<{ match: RegExp; src: string; alt: string; pad?: string }> = [
  { match: /\bmtn\b/i,               src: '/icons/mtn.png',        alt: 'MTN' },
  { match: /\bairtel\b/i,            src: '/icons/airtel.png',     alt: 'Airtel' },
  { match: /\bglo\b/i,               src: '/icons/glo.png',        alt: 'Glo' },
  { match: /\b9mobile|etisalat\b/i,  src: '/icons/9mobile.png',    alt: '9mobile' },
  { match: /\bratel\b/i,             src: '/icons/ratel.png',      alt: 'Ratel' },
  { match: /\balpha\b/i,             src: '/icons/alpha.png',      alt: 'Alpha' },
  { match: /\bkirani\b/i,            src: '/icons/kirani%20icon.png', alt: 'Kirani', pad: 'p-1' },
  { match: /\bsmile\b/i,             src: '/icons/smile.png',      alt: 'Smile' },
  { match: /\besim|e-sim\b/i,        src: '/icons/esim.png',       alt: 'eSIM' },
  { match: /\bdstv\b/i,              src: '/icons/dstv.png',       alt: 'DSTV' },
  { match: /\bgotv\b/i,              src: '/icons/gotv.png',       alt: 'GOTV' },
  { match: /\bstartimes\b/i,         src: '/icons/startimes.png',  alt: 'Startimes' },
  { match: /\bwaec\b/i,              src: '/icons/waec.png',       alt: 'WAEC' },
  { match: /\bneco\b/i,              src: '/icons/neco.png',       alt: 'NECO' },
  { match: /\bnabteb\b/i,            src: '/icons/nabteb.png',     alt: 'NABTEB' },
  { match: /\baedc\b/i,              src: '/icons/aedc.png',       alt: 'AEDC' },
  { match: /\bekedc\b/i,             src: '/icons/ekedc.png',      alt: 'EKEDC' },
  { match: /\bikeja|ikedc\b/i,       src: '/icons/ikeja.png',      alt: 'Ikeja Electric' },
  { match: /\bibedc\b/i,             src: '/icons/ibedc.png',      alt: 'IBEDC' },
  { match: /\bkedco\b/i,             src: '/icons/kedco.png',      alt: 'KEDCO' },
  { match: /\bkaduna|kaedco\b/i,     src: '/icons/kaduna.png',     alt: 'Kaduna Electric' },
  { match: /\bphedc|phed\b/i,        src: '/icons/phedc.png',      alt: 'PHEDC' },
  { match: /\bjos|jed\b/i,           src: '/icons/jos.png',        alt: 'JED' },
];

const SIZE_MAP = {
  sm: { box: 'w-9 h-9 rounded-xl', icon: 16, imgPad: 'p-1.5' },
  md: { box: 'w-12 h-12 rounded-2xl', icon: 21, imgPad: 'p-2' },
  lg: { box: 'w-16 h-16 rounded-2xl', icon: 28, imgPad: 'p-2.5' },
};

/**
 * OPay-inspired professional fintech icon component.
 * Reuses official brand logos when a service/provider matches, and renders
 * rich colored gradient squircle badges for all VTU/wallet categories.
 */
export default function ServiceIcon({ type = '', details = '', network = '', size = 'md', className = '' }: ServiceIconProps) {
  const combined = `${type} ${network} ${details}`.trim();
  const s = SIZE_MAP[size];

  // 1. Official brand/provider logo match
  for (const logo of BRAND_LOGOS) {
    if (logo.match.test(combined)) {
      return (
        <div
          className={`${s.box} bg-white border border-emerald-900/10 shadow-sm flex items-center justify-center overflow-hidden shrink-0 ${logo.pad || s.imgPad} ${className}`}
        >
          <img
            src={logo.src}
            alt={logo.alt}
            className="w-full h-full object-contain"
            loading="lazy"
          />
        </div>
      );
    }
  }

  // 2. OPay-style vibrant gradient fintech badges by service/transaction type
  const t = combined.toLowerCase();

  let gradient = 'from-emerald-500 to-teal-600';
  let IconComp: any = Wallet;

  if (t.includes('debit') || t.includes('withdraw') || t.includes('charge')) {
    gradient = 'from-rose-500 to-red-600';
    IconComp = ArrowUpRight;
  } else if (t.includes('funding') || t.includes('topup') || t.includes('top-up') || t.includes('credit') || t.includes('deposit') || t.includes('payvessel') || t.includes('paystack')) {
    gradient = 'from-emerald-500 to-green-600';
    IconComp = ArrowDownLeft;
  } else if (t.includes('transfer')) {
    gradient = 'from-cyan-500 to-teal-600';
    IconComp = Send;
  } else if (t.includes('data')) {
    gradient = 'from-emerald-500 to-teal-500';
    IconComp = Wifi;
  } else if (t.includes('airtime to cash') || t.includes('a2c')) {
    gradient = 'from-teal-500 to-emerald-600';
    IconComp = Repeat;
  } else if (t.includes('airtime')) {
    gradient = 'from-sky-500 to-blue-600';
    IconComp = Smartphone;
  } else if (t.includes('cable') || t.includes('tv')) {
    gradient = 'from-violet-500 to-purple-600';
    IconComp = Tv;
  } else if (t.includes('electric') || t.includes('power') || t.includes('meter')) {
    gradient = 'from-amber-400 to-orange-500';
    IconComp = Zap;
  } else if (t.includes('exam') || t.includes('pin')) {
    gradient = 'from-indigo-500 to-blue-600';
    IconComp = GraduationCap;
  } else if (t.includes('reseller')) {
    gradient = 'from-amber-500 to-yellow-600';
    IconComp = Briefcase;
  } else if (t.includes('referral') || t.includes('commission')) {
    gradient = 'from-pink-500 to-rose-600';
    IconComp = Gift;
  } else if (t.includes('nin') || t.includes('bvn') || t.includes('cac')) {
    gradient = 'from-emerald-600 to-teal-700';
    IconComp = ShieldCheck;
  } else if (t.includes('intl')) {
    gradient = 'from-blue-500 to-indigo-600';
    IconComp = Globe2;
  } else if (t.includes('call') || t.includes('minute')) {
    gradient = 'from-emerald-500 to-green-600';
    IconComp = PhoneCall;
  } else if (t.includes('card')) {
    gradient = 'from-slate-600 to-slate-800';
    IconComp = CreditCard;
  }

  return (
    <div
      className={`sg-icon-badge ${s.box} bg-gradient-to-br ${gradient} text-white shadow-md flex items-center justify-center shrink-0 ${className}`}
    >
      <IconComp size={s.icon} strokeWidth={2.25} className="text-white" />
    </div>
  );
}

/**
 * OPay-style Purchase Success Badge: reuses the official service/brand icon
 * with a floating verified emerald checkmark pill.
 */
export function ServiceSuccessIcon({ type = '', details = '', network = '' }: Omit<ServiceIconProps, 'size' | 'className'>) {
  return (
    <div className="relative inline-flex items-center justify-center mx-auto">
      <ServiceIcon type={type} details={details} network={network} size="lg" className="w-20 h-20 rounded-3xl shadow-xl" />
      <div className="sg-icon-badge absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-full bg-emerald-500 border-2 border-white shadow-lg flex items-center justify-center">
        <Check size={16} strokeWidth={3} className="text-white" />
      </div>
    </div>
  );
}
