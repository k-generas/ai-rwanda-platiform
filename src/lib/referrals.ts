import type {
  Language,
  ReferralEarningsSummary,
  ReferralMilestone,
  ReferralPayoutRequest,
  ReferralProfile,
  ReferralRecord
} from '../types';

export const PENDING_REF_STORAGE_KEY = 'aer_pending_ref_code';
const REF_CODE_REGEX = /^[A-Z0-9_-]{4,24}$/;

export function sanitizeReferralCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 24);
}

export function isValidReferralCodeFormat(code: string): boolean {
  return REF_CODE_REGEX.test(code);
}

export function generatePersonalReferralCode(displayName: string, uid: string): string {
  const cleanName = (displayName || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
  const prefix = cleanName.length >= 3 ? cleanName : 'RWAI';
  const cleanUid = (uid || '0000')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  // Deterministic 4-char suffix mixing leading and trailing UID chars to keep uniqueness high
  const suffix = `${cleanUid.slice(0, 2)}${cleanUid.slice(-2)}`.padEnd(4, '7').slice(0, 4);
  const candidate = sanitizeReferralCode(`${prefix}-${suffix}`);
  return isValidReferralCodeFormat(candidate) ? candidate : `AIER-${suffix}`;
}

export function buildReferralInviteLink(origin: string, code: string): string {
  const cleanOrigin = (origin || 'https://aieducation.rw').replace(/\/+$/, '');
  const cleanCode = sanitizeReferralCode(code);
  return `${cleanOrigin}/?ref=${encodeURIComponent(cleanCode)}`;
}

export function buildWhatsAppShareUrl(params: {
  code: string;
  inviteUrl: string;
  lang: Language;
  discountLabel?: string;
  context?: 'general' | 'day1' | 'certificate';
}): string {
  const cleanCode = sanitizeReferralCode(params.code);
  const discount = params.discountLabel || '10%';
  let message: string;
  if (params.lang === 'rw') {
    if (params.context === 'certificate') {
      message = `Narangije amasomo ya AI Practical Curriculum kuri AI Education Rwanda! Koresha link yanjye cyangwa kode ${cleanCode} ubone igabanyirizwa rya ${discount} igihe wiyandikisha: ${params.inviteUrl}`;
    } else if (params.context === 'day1') {
      message = `Maze kwiga Isomo ry'Umunsi wa 1 ku buntu kuri AI Education Rwanda kandi rirafasha cyane! Koresha kode yanjye ${cleanCode} ubone ${discount} y'igabanyirizwa: ${params.inviteUrl}`;
    } else {
      message = `Wige gukoresha AI mu buryo bufatika mu Kinyarwanda n'Icyongereza kuri AI Education Rwanda! Koresha link yanjye (${cleanCode}) ubone ${discount} y'igabanyirizwa: ${params.inviteUrl}`;
    }
  } else if (params.context === 'certificate') {
    message = `I just earned my AI Education Rwanda certificate! Join the practical bilingual AI curriculum and get ${discount} off with my invite link (${cleanCode}): ${params.inviteUrl}`;
  } else if (params.context === 'day1') {
    message = `I just tried Day 1 of the AI Practical Curriculum on AI Education Rwanda for free. Use my referral code ${cleanCode} for ${discount} off full enrollment: ${params.inviteUrl}`;
  } else {
    message = `Learn practical AI step by step in English & Kinyarwanda on AI Education Rwanda. Use my code ${cleanCode} for ${discount} off: ${params.inviteUrl}`;
  }
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function formatReferralDiscountLabel(profile: Pick<ReferralProfile, 'discountType' | 'discountValue'>): string {
  if (profile.discountType === 'fixed_rwf') {
    return `${Math.max(0, profile.discountValue).toLocaleString()} RWF`;
  }
  return `${Math.max(0, Math.min(100, profile.discountValue))}%`;
}

export function calculateReferralDiscount(params: {
  priceRwf: number;
  profile: ReferralProfile | null;
  currentUserUid?: string;
  enableReferrals?: boolean;
}): {
  valid: boolean;
  reason?: 'disabled' | 'not_found' | 'inactive' | 'self_referral' | 'free_course';
  discountRwf: number;
  netAmountRwf: number;
} {
  const price = Math.max(0, Math.round(params.priceRwf));
  if (params.enableReferrals === false) {
    return { valid: false, reason: 'disabled', discountRwf: 0, netAmountRwf: price };
  }
  if (!params.profile) {
    return { valid: false, reason: 'not_found', discountRwf: 0, netAmountRwf: price };
  }
  if (!params.profile.isActive) {
    return { valid: false, reason: 'inactive', discountRwf: 0, netAmountRwf: price };
  }
  if (params.currentUserUid && params.profile.ownerUid === params.currentUserUid) {
    return { valid: false, reason: 'self_referral', discountRwf: 0, netAmountRwf: price };
  }
  if (price === 0) {
    return { valid: false, reason: 'free_course', discountRwf: 0, netAmountRwf: 0 };
  }

  let rawDiscount = 0;
  if (params.profile.discountType === 'fixed_rwf') {
    rawDiscount = Math.max(0, Math.round(params.profile.discountValue));
  } else {
    const pct = Math.max(0, Math.min(100, params.profile.discountValue));
    rawDiscount = Math.round((price * pct) / 100);
  }
  const discountRwf = Math.min(price, rawDiscount);
  const netAmountRwf = Math.max(0, price - discountRwf);
  return {
    valid: true,
    discountRwf,
    netAmountRwf
  };
}

export function summarizeReferralEarnings(
  records: ReferralRecord[],
  payouts: ReferralPayoutRequest[]
): ReferralEarningsSummary {
  let totalSignups = 0;
  let pendingCount = 0;
  let verifiedCount = 0;
  let rejectedCount = 0;
  let pendingRwf = 0;
  let earnedRwf = 0;

  for (const rec of records) {
    totalSignups += 1;
    if (rec.status === 'verified') {
      verifiedCount += 1;
      earnedRwf += Math.max(0, rec.rewardRwf || 0);
    } else if (rec.status === 'payment_pending') {
      pendingCount += 1;
      pendingRwf += Math.max(0, rec.rewardRwf || 0);
    } else if (rec.status === 'rejected') {
      rejectedCount += 1;
    }
  }

  let approvedPayoutRwf = 0;
  let requestedPayoutRwf = 0;
  for (const payout of payouts) {
    if (payout.status === 'approved') {
      approvedPayoutRwf += Math.max(0, payout.amountRwf || 0);
    } else if (payout.status === 'requested') {
      requestedPayoutRwf += Math.max(0, payout.amountRwf || 0);
    }
  }

  const availableRwf = Math.max(0, earnedRwf - approvedPayoutRwf - requestedPayoutRwf);

  return {
    totalSignups,
    pendingCount,
    verifiedCount,
    rejectedCount,
    pendingRwf,
    earnedRwf,
    approvedPayoutRwf,
    requestedPayoutRwf,
    availableRwf
  };
}

export function resolveReferralMilestone(
  verifiedCount: number,
  tier: 'learner' | 'ambassador' = 'learner'
): ReferralMilestone {
  const safeCount = Math.max(0, verifiedCount);
  if (tier === 'ambassador' || safeCount >= 5) {
    return {
      key: 'ambassador',
      labelEn: 'AI Campus Ambassador',
      labelRw: 'Ambasaderi wa AI mu Rwanda',
      nextTarget: null,
      progressPct: 100,
      isAmbassador: true
    };
  }
  if (safeCount >= 3) {
    return {
      key: 'builder',
      labelEn: 'Community Builder',
      labelRw: 'Uwubaka Umuryango wa AI',
      nextTarget: 5,
      progressPct: Math.round((safeCount / 5) * 100),
      isAmbassador: false
    };
  }
  return {
    key: 'starter',
    labelEn: 'Starter Referrer',
    labelRw: 'Utumira Abandi',
    nextTarget: 3,
    progressPct: Math.round((safeCount / 3) * 100),
    isAmbassador: false
  };
}

export function readPendingRefCode(): string {
  try {
    if (typeof window === 'undefined') return '';
    const raw = window.localStorage.getItem(PENDING_REF_STORAGE_KEY) || '';
    const cleaned = sanitizeReferralCode(raw);
    return isValidReferralCodeFormat(cleaned) ? cleaned : '';
  } catch {
    return '';
  }
}

export function savePendingRefCode(rawCode: string): string {
  const cleaned = sanitizeReferralCode(rawCode);
  if (!isValidReferralCodeFormat(cleaned)) return '';
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(PENDING_REF_STORAGE_KEY, cleaned);
    }
  } catch {
    // Ignore storage quota errors
  }
  return cleaned;
}

export function clearPendingRefCode(): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(PENDING_REF_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}
