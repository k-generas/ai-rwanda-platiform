import type { User } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import type { NotificationRecord } from '../types';

export interface NotificationRecipientInput {
  uid?: string;
  email?: string;
  phone?: string;
  name?: string;
  notifyEmail?: boolean;
  notifySms?: boolean;
}

export interface ExternalDispatchResult {
  ok: boolean;
  emailActive: boolean;
  smsActive: boolean;
  emailSent: number;
  smsSent: number;
  emailSkippedReason?: string | null;
  smsSkippedReason?: string | null;
  errors?: string[];
  errorMessage?: string;
}

export async function dispatchExternalAlerts(params: {
  authUser: User;
  recipients: NotificationRecipientInput[];
  title: string;
  message: string;
  category?: NotificationRecord['category'];
  channels?: { email?: boolean; sms?: boolean };
}): Promise<ExternalDispatchResult> {
  const { authUser, recipients, title, message, category = 'system', channels } = params;
  if (recipients.length === 0) {
    return {
      ok: false,
      emailActive: false,
      smsActive: false,
      emailSent: 0,
      smsSent: 0,
      errorMessage: 'No recipients selected.'
    };
  }

  try {
    const token = await authUser.getIdToken();
    const res = await fetch('/api/notifications/dispatch', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        recipients,
        title,
        message,
        category,
        channels
      })
    });
    const json = (await res.json().catch(() => ({}))) as Partial<ExternalDispatchResult> & {
      error?: string;
    };
    if (!res.ok) {
      return {
        ok: false,
        emailActive: false,
        smsActive: false,
        emailSent: 0,
        smsSent: 0,
        errorMessage: json.error || `HTTP ${res.status}`
      };
    }
    return {
      ok: Boolean(json.ok),
      emailActive: Boolean(json.emailActive),
      smsActive: Boolean(json.smsActive),
      emailSent: Number(json.emailSent || 0),
      smsSent: Number(json.smsSent || 0),
      emailSkippedReason: json.emailSkippedReason ?? null,
      smsSkippedReason: json.smsSkippedReason ?? null,
      errors: Array.isArray(json.errors) ? json.errors : []
    };
  } catch (err) {
    return {
      ok: false,
      emailActive: false,
      smsActive: false,
      emailSent: 0,
      smsSent: 0,
      errorMessage: err instanceof Error ? err.message : 'Notification dispatch failed.'
    };
  }
}

export async function batchCreateAndDispatchNotifications(params: {
  authUser: User;
  recipients: NotificationRecipientInput[];
  title: string;
  message: string;
  category: NotificationRecord['category'];
  sendInApp?: boolean;
  sendEmail?: boolean;
  sendSms?: boolean;
}): Promise<{
  inAppSent: number;
  external: ExternalDispatchResult | null;
}> {
  const {
    authUser,
    recipients,
    title,
    message,
    category,
    sendInApp = true,
    sendEmail = true,
    sendSms = true
  } = params;

  let inAppSent = 0;
  if (sendInApp) {
    const uniqueByUid = new Map<string, NotificationRecipientInput>();
    recipients.forEach((r) => {
      if (r.uid && !uniqueByUid.has(r.uid)) {
        uniqueByUid.set(r.uid, r);
      }
    });
    const targets = Array.from(uniqueByUid.values());
    const baseTs = Date.now();
    for (let i = 0; i < targets.length; i += 10) {
      const slice = targets.slice(i, i + 10);
      await Promise.all(
        slice.map(async (r, offset) => {
          if (!r.uid) return;
          const ntfId = `ntf_${baseTs}_${i + offset}_${Math.random().toString(36).slice(2, 6)}`;
          try {
            await setDoc(doc(db, 'notifications', ntfId), {
              id: ntfId,
              userId: r.uid,
              title: title.trim().slice(0, 160),
              message: message.trim().slice(0, 600),
              category,
              isRead: false,
              createdAt: serverTimestamp()
            });
            inAppSent += 1;
          } catch {
            // Continue writing remaining notifications if one fails
          }
        })
      );
    }
  }

  let external: ExternalDispatchResult | null = null;
  if (sendEmail || sendSms) {
    external = await dispatchExternalAlerts({
      authUser,
      recipients,
      title,
      message,
      category,
      channels: { email: sendEmail, sms: sendSms }
    });
  }

  return { inAppSent, external };
}

export function formatDispatchSummary(params: {
  inAppSent: number;
  external: ExternalDispatchResult | null;
}): string {
  const parts: string[] = [];
  if (params.inAppSent > 0) {
    parts.push(`${params.inAppSent} in-app`);
  }
  if (params.external) {
    if (params.external.emailSent > 0) {
      parts.push(`${params.external.emailSent} email`);
    }
    if (params.external.smsSent > 0) {
      parts.push(`${params.external.smsSent} SMS`);
    }
    if (params.external.emailSent === 0 && params.external.smsSent === 0 && params.external.errorMessage) {
      parts.push(`external note: ${params.external.errorMessage}`);
    }
  }
  return parts.length > 0 ? `Delivered (${parts.join(' · ')}).` : 'Notification queued.';
}
