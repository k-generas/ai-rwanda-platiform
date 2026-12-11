import React, { useMemo, useState } from 'react';
import {
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { Award, CheckCircle2, Gift, RefreshCw, ShieldCheck, Users, XCircle } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import type {
  Enrollment,
  ReferralPayoutRequest,
  ReferralProfile,
  ReferralRecord
} from '../../types';
import { COURSES } from '../../data/curriculum';
import { downloadCsv } from '../../lib/csvExport';
import {
  formatReferralDiscountLabel,
  isValidReferralCodeFormat,
  sanitizeReferralCode
} from '../../lib/referrals';
import type { AuditWriteParams, ControlCenterData } from './ControlCenterTypes';

interface ReferralsAdminPanelProps {
  user: User;
  data: ControlCenterData;
  onWriteAudit: (params: AuditWriteParams) => Promise<void>;
  onRefreshData: () => Promise<void>;
}

export function ReferralsAdminPanel({
  user,
  data,
  onWriteAudit,
  onRefreshData
}: ReferralsAdminPanelProps) {
  const {
    users,
    courses,
    referralProfiles,
    referrals,
    referralPayouts,
    settings
  } = data;
  const courseCatalog = courses.length > 0 ? courses : COURSES;

  const [subTab, setSubTab] = useState<'payouts' | 'ambassadors' | 'attributions'>('payouts');
  const [payoutFilter, setPayoutFilter] = useState<'requested' | 'approved' | 'rejected' | 'all'>('requested');
  const [payoutNotes, setPayoutNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Ambassador / Referrer search & editor
  const [profileSearch, setProfileSearch] = useState('');
  const [editingProfile, setEditingProfile] = useState<ReferralProfile | null>(null);
  const [editTier, setEditTier] = useState<'learner' | 'ambassador'>('learner');
  const [editDiscountType, setEditDiscountType] = useState<'percent' | 'fixed_rwf'>('percent');
  const [editDiscountValue, setEditDiscountValue] = useState<number>(10);
  const [editRewardRwf, setEditRewardRwf] = useState<number>(250);
  const [editIsActive, setEditIsActive] = useState<boolean>(true);
  const [editSaving, setEditSaving] = useState(false);

  // Create official Ambassador Code form
  const [newAmbUserUid, setNewAmbUserUid] = useState('');
  const [newAmbCode, setNewAmbCode] = useState('');
  const [newAmbTier, setNewAmbTier] = useState<'learner' | 'ambassador'>('ambassador');
  const [newAmbDiscountType, setNewAmbDiscountType] = useState<'percent' | 'fixed_rwf'>('percent');
  const [newAmbDiscountValue, setNewAmbDiscountValue] = useState<number>(
    settings?.referralDiscountPercent ?? 15
  );
  const [newAmbRewardRwf, setNewAmbRewardRwf] = useState<number>(
    settings?.referralRewardRwf ?? 500
  );
  const [creatingAmb, setCreatingAmb] = useState(false);

  // Attributions filter
  const [attrFilter, setAttrFilter] = useState<
    'all' | 'signed_up' | 'payment_pending' | 'verified' | 'rejected'
  >('all');

  const kpis = useMemo(() => {
    const activeProfiles = referralProfiles.filter((p) => p.isActive).length;
    const ambassadors = referralProfiles.filter((p) => p.tier === 'ambassador').length;
    const verifiedConversions = referrals.filter((r) => r.status === 'verified').length;
    const pendingPayouts = referralPayouts.filter((p) => p.status === 'requested');
    const pendingPayoutRwf = pendingPayouts.reduce((sum, p) => sum + (p.amountRwf || 0), 0);
    const totalEarnedRwf = referralProfiles.reduce((sum, p) => sum + (p.earnedRwf || 0), 0);
    const totalRedeemedRwf = referralProfiles.reduce((sum, p) => sum + (p.redeemedRwf || 0), 0);
    return {
      activeProfiles,
      ambassadors,
      verifiedConversions,
      pendingPayoutCount: pendingPayouts.length,
      pendingPayoutRwf,
      totalEarnedRwf,
      totalRedeemedRwf
    };
  }, [referralProfiles, referrals, referralPayouts]);

  const sortedProfiles = useMemo(() => {
    const q = profileSearch.trim().toLowerCase();
    return [...referralProfiles]
      .filter(
        (p) =>
          !q ||
          p.code.toLowerCase().includes(q) ||
          p.referrerName.toLowerCase().includes(q) ||
          p.tier.toLowerCase().includes(q)
      )
      .sort(
        (a, b) =>
          b.verifiedReferrals - a.verifiedReferrals ||
          b.earnedRwf - a.earnedRwf ||
          b.totalSignups - a.totalSignups
      );
  }, [referralProfiles, profileSearch]);

  const filteredPayouts = useMemo(
    () =>
      referralPayouts.filter((p) => payoutFilter === 'all' || p.status === payoutFilter),
    [referralPayouts, payoutFilter]
  );

  const filteredReferrals = useMemo(
    () => referrals.filter((r) => attrFilter === 'all' || r.status === attrFilter),
    [referrals, attrFilter]
  );

  const handleOpenEditProfile = (profile: ReferralProfile) => {
    setEditingProfile(profile);
    setEditTier(profile.tier);
    setEditDiscountType(profile.discountType);
    setEditDiscountValue(profile.discountValue);
    setEditRewardRwf(profile.rewardRwfPerReferral);
    setEditIsActive(profile.isActive);
  };

  const handleSaveProfileEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProfile) return;
    setEditSaving(true);
    setNotice(null);
    try {
      await updateDoc(doc(db, 'referralProfiles', editingProfile.code), {
        tier: editTier,
        discountType: editDiscountType,
        discountValue: Math.max(0, Number(editDiscountValue) || 0),
        rewardRwfPerReferral: Math.max(0, Number(editRewardRwf) || 0),
        isActive: editIsActive,
        updatedAt: serverTimestamp()
      });

      await onWriteAudit({
        action: 'UPDATE_REFERRAL_PROFILE',
        targetCollection: 'referralProfiles',
        targetId: editingProfile.code,
        previousState: `${editingProfile.tier} (${editingProfile.discountValue}, reward=${editingProfile.rewardRwfPerReferral}, active=${editingProfile.isActive})`,
        newState: `${editTier} (${editDiscountValue}, reward=${editRewardRwf}, active=${editIsActive})`,
        summary: `Updated referral profile ${editingProfile.code} for ${editingProfile.referrerName}`
      });

      setNotice({
        type: 'ok',
        text: `Updated referral profile ${editingProfile.code}.`
      });
      setEditingProfile(null);
      await onRefreshData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `referralProfiles/${editingProfile.code}`);
    } finally {
      setEditSaving(false);
    }
  };

  const handleCreateAmbassadorCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetUser = users.find((u) => u.uid === newAmbUserUid);
    if (!targetUser) {
      setNotice({ type: 'err', text: 'Select a registered learner/user account first.' });
      return;
    }
    const cleanCode = sanitizeReferralCode(newAmbCode);
    if (!isValidReferralCodeFormat(cleanCode)) {
      setNotice({
        type: 'err',
        text: 'Code must be 4–24 uppercase letters, numbers, dashes, or underscores.'
      });
      return;
    }

    setCreatingAmb(true);
    setNotice(null);
    try {
      const ref = doc(db, 'referralProfiles', cleanCode);
      const existing = await getDoc(ref);
      if (existing.exists()) {
        setNotice({ type: 'err', text: `Referral code ${cleanCode} already exists.` });
        setCreatingAmb(false);
        return;
      }

      await setDoc(ref, {
        code: cleanCode,
        ownerUid: targetUser.uid,
        referrerName: targetUser.displayName || 'Ambassador',
        tier: newAmbTier,
        discountType: newAmbDiscountType,
        discountValue: Math.max(0, Number(newAmbDiscountValue) || 0),
        rewardRwfPerReferral: Math.max(0, Number(newAmbRewardRwf) || 0),
        isActive: true,
        totalSignups: 0,
        verifiedReferrals: 0,
        earnedRwf: 0,
        redeemedRwf: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      await onWriteAudit({
        action: 'CREATE_AMBASSADOR_CODE',
        targetCollection: 'referralProfiles',
        targetId: cleanCode,
        newState: `${newAmbTier} · ${newAmbDiscountType}=${newAmbDiscountValue} · reward=${newAmbRewardRwf}`,
        summary: `Issued ${newAmbTier} referral code ${cleanCode} to ${targetUser.email}`
      });

      setNewAmbCode('');
      setNewAmbUserUid('');
      setNotice({
        type: 'ok',
        text: `Issued ${newAmbTier} code ${cleanCode} to ${targetUser.displayName}.`
      });
      await onRefreshData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `referralProfiles/${cleanCode}`);
    } finally {
      setCreatingAmb(false);
    }
  };

  const handleProcessPayout = async (
    payout: ReferralPayoutRequest,
    decision: 'approved' | 'rejected'
  ) => {
    setBusyId(payout.id);
    setNotice(null);
    const note =
      payoutNotes[payout.id]?.trim() ||
      (decision === 'approved'
        ? payout.payoutType === 'course_credit'
          ? 'Approved and course unlocked via referral credits'
          : 'Approved and settled via Mobile Money'
        : 'Payout request declined');

    try {
      const targetUser = users.find((u) => u.uid === payout.userId);
      const enrollmentId =
        payout.payoutType === 'course_credit' && payout.targetCourseId
          ? `${payout.userId}_${payout.targetCourseId}`
          : null;
      const targetCourse = courseCatalog.find((c) => c.id === payout.targetCourseId);

      await runTransaction(db, async (tx) => {
        // 1. ALL READS FIRST
        const payoutRef = doc(db, 'referralPayouts', payout.id);
        const profileRef = doc(db, 'referralProfiles', payout.referralCode);
        const payoutSnap = await tx.get(payoutRef);
        const profileSnap = await tx.get(profileRef);
        const enrRef = enrollmentId ? doc(db, 'enrollments', enrollmentId) : null;
        const enrSnap = enrRef ? await tx.get(enrRef) : null;

        if (!payoutSnap.exists()) {
          throw new Error('Payout request document not found.');
        }
        const livePayout = payoutSnap.data() as ReferralPayoutRequest;
        if (livePayout.status !== 'requested') {
          throw new Error(`Request is already marked as ${livePayout.status}.`);
        }

        if (decision === 'approved' && profileSnap.exists()) {
          const prof = profileSnap.data() as ReferralProfile;
          const nextRedeemed = (prof.redeemedRwf || 0) + payout.amountRwf;
          if (nextRedeemed > (prof.earnedRwf || 0)) {
            throw new Error(
              `Cannot approve: redeemed (${nextRedeemed.toLocaleString()} RWF) would exceed earned (${(prof.earnedRwf || 0).toLocaleString()} RWF).`
            );
          }

          // 2. WRITES
          tx.update(profileRef, {
            redeemedRwf: nextRedeemed,
            updatedAt: serverTimestamp()
          });
        }

        tx.update(payoutRef, {
          status: decision,
          processedBy: user.email || user.uid,
          adminNote: note,
          updatedAt: serverTimestamp()
        });

        if (decision === 'approved' && enrRef && payout.targetCourseId) {
          const existingEnr = enrSnap?.exists() ? (enrSnap.data() as Enrollment) : null;
          tx.set(enrRef, {
            id: enrollmentId,
            userId: payout.userId,
            courseId: payout.targetCourseId,
            userEmail: targetUser?.email || existingEnr?.userEmail || 'learner@aieducation.rw',
            userName: targetUser?.displayName || existingEnr?.userName || payout.userName,
            status: 'active',
            accessType: 'sponsored',
            paymentRef: existingEnr?.paymentRef || payout.id,
            amountRwf: existingEnr?.amountRwf ?? 0,
            completedDays: existingEnr?.completedDays ?? [],
            currentDay: existingEnr?.currentDay ?? 1,
            grantedBy: user.email || user.uid,
            grantReason: `Referral credit redemption (${payout.amountRwf.toLocaleString()} RWF)`,
            createdAt: existingEnr?.createdAt || serverTimestamp(),
            updatedAt: serverTimestamp()
          });
        }

        const notifId = `ntf_po_${Date.now()}`;
        tx.set(doc(db, 'notifications', notifId), {
          id: notifId,
          userId: payout.userId,
          title:
            decision === 'approved'
              ? payout.payoutType === 'course_credit'
                ? `Course Unlocked via Referral Credit: ${targetCourse?.title.en || payout.targetCourseId}`
                : `Referral Payout Approved: ${payout.amountRwf.toLocaleString()} RWF`
              : 'Referral Redemption Request Update',
          message:
            decision === 'approved'
              ? payout.payoutType === 'course_credit'
                ? `Your ${payout.amountRwf.toLocaleString()} RWF referral credit unlocked ${targetCourse?.title.en || payout.targetCourseId}. Open My Courses to start learning.`
                : `Your ${payout.amountRwf.toLocaleString()} RWF Mobile Money payout (${payout.phoneMasked || payout.provider}) has been approved: ${note}`
              : `Your ${payout.amountRwf.toLocaleString()} RWF redemption request was declined: ${note}`,
          category: 'referral',
          isRead: false,
          createdAt: serverTimestamp()
        });
      });

      await onWriteAudit({
        action: decision === 'approved' ? 'APPROVE_REFERRAL_PAYOUT' : 'REJECT_REFERRAL_PAYOUT',
        targetCollection: 'referralPayouts',
        targetId: payout.id,
        previousState: payout.status,
        newState: decision,
        reason: note,
        summary: `${decision === 'approved' ? 'Approved' : 'Rejected'} ${payout.amountRwf.toLocaleString()} RWF ${payout.payoutType} for ${payout.userName}`
      });

      setNotice({
        type: 'ok',
        text: `${decision === 'approved' ? 'Approved' : 'Rejected'} ${payout.amountRwf.toLocaleString()} RWF request for ${payout.userName}.`
      });
      await onRefreshData();
    } catch (err) {
      if (err instanceof Error && !err.message.includes('Missing or insufficient')) {
        setNotice({ type: 'err', text: err.message });
      } else {
        handleFirestoreError(err, OperationType.WRITE, `referralPayouts/${payout.id}`);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleReviewAttribution = async (
    rec: ReferralRecord,
    nextStatus: 'verified' | 'rejected'
  ) => {
    if (rec.status === nextStatus) return;
    setBusyId(rec.id);
    setNotice(null);
    try {
      await runTransaction(db, async (tx) => {
        // 1. ALL READS FIRST
        const recRef = doc(db, 'referrals', rec.id);
        const profRef = doc(db, 'referralProfiles', rec.referralCode);
        const recSnap = await tx.get(recRef);
        const profSnap = await tx.get(profRef);

        if (!recSnap.exists()) {
          throw new Error('Referral attribution record no longer exists.');
        }
        const liveRec = recSnap.data() as ReferralRecord;
        const wasVerified = liveRec.status === 'verified';

        // 2. WRITES
        tx.update(recRef, {
          status: nextStatus,
          verifiedBy: user.email || user.uid,
          updatedAt: serverTimestamp()
        });

        if (profSnap.exists()) {
          const prof = profSnap.data() as ReferralProfile;
          if (!wasVerified && nextStatus === 'verified') {
            const nextVerified = (prof.verifiedReferrals || 0) + 1;
            tx.update(profRef, {
              verifiedReferrals: nextVerified,
              earnedRwf: (prof.earnedRwf || 0) + (liveRec.rewardRwf || 0),
              totalSignups: Math.max(prof.totalSignups || 0, nextVerified),
              updatedAt: serverTimestamp()
            });

            const notifId = `ntf_ref_${Date.now()}`;
            tx.set(doc(db, 'notifications', notifId), {
              id: notifId,
              userId: liveRec.referrerUid,
              title: `Referral Reward Unlocked: +${(liveRec.rewardRwf || 0).toLocaleString()} RWF`,
              message: `${liveRec.referredName} was verified on code ${liveRec.referralCode}. ${(liveRec.rewardRwf || 0).toLocaleString()} RWF added to your rewards.`,
              category: 'referral',
              isRead: false,
              createdAt: serverTimestamp()
            });
          } else if (wasVerified && nextStatus === 'rejected') {
            const nextVerified = Math.max(0, (prof.verifiedReferrals || 0) - 1);
            const floorEarned = prof.redeemedRwf || 0;
            const nextEarned = Math.max(floorEarned, (prof.earnedRwf || 0) - (liveRec.rewardRwf || 0));
            tx.update(profRef, {
              verifiedReferrals: nextVerified,
              earnedRwf: nextEarned,
              updatedAt: serverTimestamp()
            });
          }
        }
      });

      await onWriteAudit({
        action: nextStatus === 'verified' ? 'VERIFY_REFERRAL' : 'REJECT_REFERRAL',
        targetCollection: 'referrals',
        targetId: rec.id,
        previousState: rec.status,
        newState: nextStatus,
        summary: `Marked referral ${rec.referralCode} -> ${rec.referredName} as ${nextStatus}`
      });

      setNotice({
        type: 'ok',
        text: `Updated referral ${rec.referredName} (${rec.referralCode}) to ${nextStatus}.`
      });
      await onRefreshData();
    } catch (err) {
      if (err instanceof Error && !err.message.includes('Missing or insufficient')) {
        setNotice({ type: 'err', text: err.message });
      } else {
        handleFirestoreError(err, OperationType.WRITE, `referrals/${rec.id}`);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleSyncProfileStats = async (profile: ReferralProfile) => {
    setBusyId(profile.code);
    setNotice(null);
    try {
      const matchingRefs = referrals.filter((r) => r.referralCode === profile.code);
      const totalSignups = matchingRefs.length;
      const verified = matchingRefs.filter((r) => r.status === 'verified');
      const verifiedReferrals = verified.length;
      const earnedRwf = verified.reduce((sum, r) => sum + (r.rewardRwf || 0), 0);
      const redeemedRwf = Math.min(
        earnedRwf,
        referralPayouts
          .filter((p) => p.referralCode === profile.code && p.status === 'approved')
          .reduce((sum, p) => sum + (p.amountRwf || 0), 0)
      );

      await updateDoc(doc(db, 'referralProfiles', profile.code), {
        totalSignups,
        verifiedReferrals,
        earnedRwf,
        redeemedRwf,
        updatedAt: serverTimestamp()
      });

      setNotice({
        type: 'ok',
        text: `Synced ${profile.code}: ${totalSignups} signups, ${verifiedReferrals} verified, ${earnedRwf.toLocaleString()} RWF earned.`
      });
      await onRefreshData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `referralProfiles/${profile.code}`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#F9F9FB] border border-black/[0.08] rounded-xl p-5">
          <p className="text-[15px] font-medium text-[#5D5D66] flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[#0D7A5F]" />
            <span>Active Referrers</span>
          </p>
          <p className="text-2xl sm:text-[28px] font-display font-semibold tabular-nums text-[#0D0D0F] mt-1">
            {kpis.activeProfiles}
          </p>
          <p className="text-sm text-[#5D5D66] mt-0.5">
            {kpis.ambassadors} Ambassador tier
          </p>
        </div>

        <div className="bg-[#F9F9FB] border border-black/[0.08] rounded-xl p-5">
          <p className="text-[15px] font-medium text-[#5D5D66] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#0D7A5F]" />
            <span>Verified Referrals</span>
          </p>
          <p className="text-2xl sm:text-[28px] font-display font-semibold tabular-nums text-[#0D7A5F] mt-1">
            {kpis.verifiedConversions}
          </p>
          <p className="text-sm text-[#5D5D66] mt-0.5">
            {referrals.length} total attributions
          </p>
        </div>

        <div className="bg-[#FFFBEB] border border-[#D97706]/25 rounded-xl p-5">
          <p className="text-[15px] font-medium text-[#92400E] flex items-center gap-1.5">
            <Gift className="w-4 h-4" />
            <span>Pending Payouts</span>
          </p>
          <p className="text-2xl sm:text-[28px] font-display font-semibold tabular-nums text-[#B45309] mt-1">
            {kpis.pendingPayoutCount}
          </p>
          <p className="text-sm text-[#92400E] tabular-nums mt-0.5">
            {kpis.pendingPayoutRwf.toLocaleString()} RWF requested
          </p>
        </div>

        <div className="bg-[#F2FBF8] border border-[#0D7A5F]/20 rounded-xl p-5">
          <p className="text-[15px] font-medium text-[#0D7A5F] flex items-center gap-1.5">
            <Award className="w-4 h-4" />
            <span>Rewards Earned / Paid</span>
          </p>
          <p className="text-2xl sm:text-[28px] font-display font-semibold tabular-nums text-[#0D0D0F] mt-1">
            {kpis.totalEarnedRwf.toLocaleString()} RWF
          </p>
          <p className="text-sm text-[#0D7A5F] tabular-nums mt-0.5">
            {kpis.totalRedeemedRwf.toLocaleString()} RWF redeemed
          </p>
        </div>
      </div>

      {notice && (
        <div
          className={`rounded-xl px-4 py-3 text-[15px] border ${
            notice.type === 'ok'
              ? 'bg-[#ECFDF5] border-[#0D7A5F]/25 text-[#0D7A5F]'
              : 'bg-[#FEF2F2] border-[#DC2626]/25 text-[#DC2626]'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F4F5F7] rounded-xl">
          {(
            [
              {
                id: 'payouts',
                label: `Payout & Credit Queue (${kpis.pendingPayoutCount})`
              },
              {
                id: 'ambassadors',
                label: `Referrers & Ambassadors (${referralProfiles.length})`
              },
              {
                id: 'attributions',
                label: `Attribution Ledger (${referrals.length})`
              }
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={`px-3.5 py-2 text-[15px] font-medium rounded-lg transition-colors ${
                subTab === item.id
                  ? 'bg-white text-[#0D0D0F] shadow-xs'
                  : 'text-[#5D5D66] hover:text-[#0D0D0F]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() =>
            downloadCsv(
              `referral-leaderboard-${Date.now()}.csv`,
              ['Code', 'Referrer', 'Tier', 'Discount', 'Reward RWF', 'Signups', 'Verified', 'Earned RWF', 'Redeemed RWF', 'Active'],
              sortedProfiles.map((p) => [
                p.code,
                p.referrerName,
                p.tier,
                formatReferralDiscountLabel(p),
                p.rewardRwfPerReferral,
                p.totalSignups,
                p.verifiedReferrals,
                p.earnedRwf,
                p.redeemedRwf,
                p.isActive ? 'active' : 'paused'
              ])
            )
          }
          className="px-4 py-2 text-[15px] font-medium border border-black/15 rounded-lg bg-white hover:border-black/35"
        >
          Export Referrals CSV
        </button>
      </div>

      {/* SUB-TAB 1: PAYOUT & CREDIT APPROVAL QUEUE */}
      {subTab === 'payouts' && (
        <div className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-[22px] sm:text-[26px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#0D0D0F]">
                MoMo Payout &amp; Course Credit Approvals
              </h2>
              <p className="text-[15px] text-[#5D5D66] mt-0.5">
                Approving a MoMo payout marks it settled; approving a Course Credit request automatically activates enrollment for the learner.
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#F4F5F7] rounded-xl">
              {(['requested', 'approved', 'rejected', 'all'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setPayoutFilter(st)}
                  className={`px-3 py-1.5 text-[15px] font-medium rounded-lg capitalize ${
                    payoutFilter === st ? 'bg-white text-[#0D0D0F] shadow-xs' : 'text-[#5D5D66]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {filteredPayouts.length === 0 ? (
            <div className="bg-[#F9F9FB] border border-black/[0.06] rounded-xl p-6 text-[15px] text-[#5D5D66]">
              No redemption requests in this filter.
            </div>
          ) : (
            <div className="divide-y divide-black/[0.06]">
              {filteredPayouts.map((po) => (
                <div
                  key={po.id}
                  className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-[15px]"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[#0D0D0F]">{po.userName}</span>
                      <span className="font-mono text-sm px-2 py-0.5 rounded bg-[#F4F5F7] text-[#0D0D0F]">
                        {po.referralCode}
                      </span>
                      <span
                        className={`text-sm uppercase font-semibold ${
                          po.status === 'approved'
                            ? 'text-[#0D7A5F]'
                            : po.status === 'rejected'
                              ? 'text-[#DC2626]'
                              : 'text-[#B45309]'
                        }`}
                      >
                        {po.status}
                      </span>
                    </div>
                    <p className="text-[#5D5D66]">
                      <strong className="font-mono text-[#0D0D0F] tabular-nums">
                        {po.amountRwf.toLocaleString()} RWF
                      </strong>{' '}
                      ·{' '}
                      {po.payoutType === 'course_credit'
                        ? `Course Credit -> ${po.targetCourseId}`
                        : `${po.provider.replace('_', ' ').toUpperCase()} · ${po.phoneMasked || 'masked phone'}`}
                    </p>
                    {po.adminNote && (
                      <p className="text-sm text-[#5D5D66]">
                        Note: {po.adminNote} {po.processedBy ? `(${po.processedBy})` : ''}
                      </p>
                    )}
                  </div>

                  {po.status === 'requested' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={payoutNotes[po.id] ?? ''}
                        onChange={(e) =>
                          setPayoutNotes((prev) => ({ ...prev, [po.id]: e.target.value }))
                        }
                        placeholder="MoMo TX ID or approval note..."
                        className="px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                      />
                      <button
                        type="button"
                        disabled={busyId === po.id}
                        onClick={() => handleProcessPayout(po, 'approved')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-[15px] font-medium text-white bg-[#0D7A5F] hover:bg-[#095945] rounded-lg disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          {po.payoutType === 'course_credit'
                            ? 'Approve & Unlock Course'
                            : 'Approve Payout'}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === po.id}
                        onClick={() => handleProcessPayout(po, 'rejected')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[15px] font-medium text-[#DC2626] border border-[#DC2626]/30 rounded-lg disabled:opacity-50"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>Decline</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: AMBASSADORS & REFERRERS DIRECTORY + CODE CREATOR */}
      {subTab === 'ambassadors' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-4 bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4">
            <h2 className="text-[20px] sm:text-[22px] font-display font-bold text-[#0D0D0F]">
              Issue Ambassador / Partner Code
            </h2>
            <p className="text-[15px] text-[#5D5D66]">
              Assign a custom code (e.g. KIGALI-AI or UR-TECH) with elevated ambassador discount and RWF reward rates.
            </p>
            <form onSubmit={handleCreateAmbassadorCode} className="space-y-3.5">
              <div>
                <label className="block text-[15px] font-medium mb-1">Account Owner</label>
                <select
                  required
                  value={newAmbUserUid}
                  onChange={(e) => setNewAmbUserUid(e.target.value)}
                  className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg bg-white"
                >
                  <option value="">-- Select registered user --</option>
                  {users.map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.displayName} ({u.email})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[15px] font-medium mb-1">Custom Referral Code</label>
                <input
                  type="text"
                  required
                  value={newAmbCode}
                  onChange={(e) => setNewAmbCode(sanitizeReferralCode(e.target.value))}
                  placeholder="e.g. KIGALI-AI"
                  className="w-full px-3.5 py-2 text-[15px] font-mono uppercase border border-black/15 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[15px] font-medium mb-1">Tier</label>
                  <select
                    value={newAmbTier}
                    onChange={(e) =>
                      setNewAmbTier(e.target.value as 'learner' | 'ambassador')
                    }
                    className="w-full px-3 py-2 text-[15px] border border-black/15 rounded-lg bg-white"
                  >
                    <option value="ambassador">Ambassador</option>
                    <option value="learner">Learner</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[15px] font-medium mb-1">Discount Type</label>
                  <select
                    value={newAmbDiscountType}
                    onChange={(e) =>
                      setNewAmbDiscountType(e.target.value as 'percent' | 'fixed_rwf')
                    }
                    className="w-full px-3 py-2 text-[15px] border border-black/15 rounded-lg bg-white"
                  >
                    <option value="percent">Percent (%)</option>
                    <option value="fixed_rwf">Fixed (RWF)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[15px] font-medium mb-1">
                    Friend Discount ({newAmbDiscountType === 'percent' ? '%' : 'RWF'})
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={newAmbDiscountValue}
                    onChange={(e) => setNewAmbDiscountValue(Number(e.target.value))}
                    className="w-full px-3 py-2 text-[15px] font-mono border border-black/15 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[15px] font-medium mb-1">Reward / Signup (RWF)</label>
                  <input
                    type="number"
                    min={0}
                    step={50}
                    required
                    value={newAmbRewardRwf}
                    onChange={(e) => setNewAmbRewardRwf(Number(e.target.value))}
                    className="w-full px-3 py-2 text-[15px] font-mono border border-black/15 rounded-lg"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={creatingAmb}
                className="w-full px-4 py-2.5 text-[15px] font-semibold text-white bg-[#0D7A5F] hover:bg-[#095945] rounded-lg disabled:opacity-50"
              >
                {creatingAmb ? 'Issuing...' : 'Issue Referral Code'}
              </button>
            </form>

            {editingProfile && (
              <form
                onSubmit={handleSaveProfileEdit}
                className="pt-5 mt-5 border-t border-black/[0.08] space-y-3 bg-[#F9F9FB] rounded-xl p-4"
              >
                <div className="flex items-center justify-between">
                  <p className="text-[15px] font-semibold text-[#0D7A5F]">
                    Editing <span className="font-mono">{editingProfile.code}</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => setEditingProfile(null)}
                    className="text-sm text-[#5D5D66] hover:underline"
                  >
                    Cancel
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-sm font-medium mb-1">Tier</label>
                    <select
                      value={editTier}
                      onChange={(e) =>
                        setEditTier(e.target.value as 'learner' | 'ambassador')
                      }
                      className="w-full px-3 py-2 text-[15px] border border-black/15 rounded-lg bg-white"
                    >
                      <option value="learner">Learner</option>
                      <option value="ambassador">Ambassador</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Type</label>
                    <select
                      value={editDiscountType}
                      onChange={(e) =>
                        setEditDiscountType(e.target.value as 'percent' | 'fixed_rwf')
                      }
                      className="w-full px-3 py-2 text-[15px] border border-black/15 rounded-lg bg-white"
                    >
                      <option value="percent">Percent</option>
                      <option value="fixed_rwf">Fixed RWF</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Discount</label>
                    <input
                      type="number"
                      min={0}
                      value={editDiscountValue}
                      onChange={(e) => setEditDiscountValue(Number(e.target.value))}
                      className="w-full px-3 py-2 text-[15px] font-mono border border-black/15 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Reward RWF</label>
                    <input
                      type="number"
                      min={0}
                      step={50}
                      value={editRewardRwf}
                      onChange={(e) => setEditRewardRwf(Number(e.target.value))}
                      className="w-full px-3 py-2 text-[15px] font-mono border border-black/15 rounded-lg bg-white"
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-[15px]">
                  <input
                    type="checkbox"
                    checked={editIsActive}
                    onChange={(e) => setEditIsActive(e.target.checked)}
                  />
                  <span>Code Active</span>
                </label>
                <button
                  type="submit"
                  disabled={editSaving}
                  className="w-full px-4 py-2.5 text-[15px] font-semibold text-white bg-[#0D0D0F] rounded-lg"
                >
                  {editSaving ? 'Saving...' : 'Save Changes'}
                </button>
              </form>
            )}
          </div>

          <div className="lg:col-span-8 bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-[20px] sm:text-[22px] font-display font-bold text-[#0D0D0F]">
                Referrer Leaderboard
              </h2>
              <input
                type="search"
                value={profileSearch}
                onChange={(e) => setProfileSearch(e.target.value)}
                placeholder="Search code or name..."
                className="w-full sm:w-64 px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
              />
            </div>

            {sortedProfiles.length === 0 ? (
              <p className="text-[15px] text-[#5D5D66] py-6">No referral profiles created yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[15px] border-collapse">
                  <thead>
                    <tr className="border-b border-black/[0.08] text-sm text-[#5D5D66]">
                      <th className="py-2.5 pr-3 font-medium">Code &amp; Owner</th>
                      <th className="py-2.5 pr-3 font-medium">Offer</th>
                      <th className="py-2.5 pr-3 font-medium">Signups / Paid</th>
                      <th className="py-2.5 pr-3 font-medium">Earned / Redeemed</th>
                      <th className="py-2.5 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.06]">
                    {sortedProfiles.map((prof) => (
                      <tr key={prof.code} className="hover:bg-[#F9F9FB]">
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-[#0D0D0F]">{prof.code}</span>
                            <span
                              className={`text-sm font-medium capitalize px-2 py-0.5 rounded ${
                                prof.tier === 'ambassador'
                                  ? 'bg-[#ECFDF5] text-[#0D7A5F]'
                                  : 'bg-[#F4F5F7] text-[#5D5D66]'
                              }`}
                            >
                              {prof.tier}
                            </span>
                            {!prof.isActive && (
                              <span className="text-sm font-semibold uppercase text-[#DC2626]">
                                Paused
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-[#5D5D66]">{prof.referrerName}</p>
                        </td>
                        <td className="py-3 pr-3 font-mono text-sm text-[#0D0D0F]">
                          <div>{formatReferralDiscountLabel(prof)} off</div>
                          <div className="text-[#0D7A5F]">+{prof.rewardRwfPerReferral} RWF</div>
                        </td>
                        <td className="py-3 pr-3 font-mono tabular-nums">
                          {prof.totalSignups} /{' '}
                          <strong className="text-[#0D7A5F]">{prof.verifiedReferrals}</strong>
                        </td>
                        <td className="py-3 pr-3 font-mono tabular-nums text-sm">
                          <div>{prof.earnedRwf.toLocaleString()} RWF</div>
                          <div className="text-[#5D5D66]">
                            -{prof.redeemedRwf.toLocaleString()} RWF paid
                          </div>
                        </td>
                        <td className="py-3 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleOpenEditProfile(prof)}
                            className="px-3 py-1.5 text-sm font-medium border border-black/15 rounded-lg hover:border-black/35"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={busyId === prof.code}
                            onClick={() => handleSyncProfileStats(prof)}
                            title="Recompute totals from referral & payout records"
                            className="p-2 text-[#5D5D66] border border-black/15 rounded-lg hover:text-[#0D0D0F]"
                          >
                            <RefreshCw className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: REFERRAL ATTRIBUTION LEDGER */}
      {subTab === 'attributions' && (
        <div className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-[22px] sm:text-[26px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#0D0D0F]">
                Referral Attribution &amp; Conversion Ledger
              </h2>
              <p className="text-[15px] text-[#5D5D66] mt-0.5">
                Every account is locked to at most one referrer. Self-referrals are blocked in security rules and checkout.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F4F5F7] rounded-xl">
              {(['all', 'signed_up', 'payment_pending', 'verified', 'rejected'] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setAttrFilter(st)}
                    className={`px-3 py-1.5 text-[15px] font-medium rounded-lg capitalize ${
                      attrFilter === st ? 'bg-white text-[#0D0D0F] shadow-xs' : 'text-[#5D5D66]'
                    }`}
                  >
                    {st.replace('_', ' ')}
                  </button>
                )
              )}
            </div>
          </div>

          {filteredReferrals.length === 0 ? (
            <p className="text-[15px] text-[#5D5D66] py-6">No referral attributions match this filter.</p>
          ) : (
            <div className="divide-y divide-black/[0.06]">
              {filteredReferrals.map((rec) => (
                <div
                  key={rec.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[15px]"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[#0D0D0F]">{rec.referredName}</span>
                      <span className="text-[#5D5D66]">invited by</span>
                      <span className="font-medium text-[#0D0D0F]">{rec.referrerName}</span>
                      <span className="font-mono text-sm px-2 py-0.5 rounded bg-[#F4F5F7]">
                        {rec.referralCode}
                      </span>
                    </div>
                    <p className="text-sm text-[#5D5D66]">
                      Discount: {rec.discountRwf.toLocaleString()} RWF · Reward:{' '}
                      {rec.rewardRwf.toLocaleString()} RWF
                      {rec.courseId ? ` · Course: ${rec.courseId}` : ''}
                      {rec.verifiedBy ? ` · Reviewed by ${rec.verifiedBy}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-sm uppercase font-semibold mr-2 ${
                        rec.status === 'verified'
                          ? 'text-[#0D7A5F]'
                          : rec.status === 'payment_pending'
                            ? 'text-[#B45309]'
                            : rec.status === 'rejected'
                              ? 'text-[#DC2626]'
                              : 'text-[#5D5D66]'
                      }`}
                    >
                      {rec.status.replace('_', ' ')}
                    </span>

                    {rec.status !== 'verified' && (
                      <button
                        type="button"
                        disabled={busyId === rec.id}
                        onClick={() => handleReviewAttribution(rec, 'verified')}
                        className="px-3.5 py-1.5 text-sm font-semibold text-white bg-[#0D7A5F] rounded-lg"
                      >
                        Verify Reward
                      </button>
                    )}
                    {rec.status !== 'rejected' && (
                      <button
                        type="button"
                        disabled={busyId === rec.id}
                        onClick={() => handleReviewAttribution(rec, 'rejected')}
                        className="px-3.5 py-1.5 text-sm font-medium text-[#DC2626] border border-[#DC2626]/30 rounded-lg"
                      >
                        Reject
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
