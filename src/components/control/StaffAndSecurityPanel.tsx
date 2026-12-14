import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Copy, Download, ExternalLink, Globe, RefreshCw, Save } from 'lucide-react';
import { doc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  BOOTSTRAPPED_SUPERADMIN_EMAILS,
  db,
  handleFirestoreError,
  isBootstrappedSuperadminEmail,
  OperationType
} from '../../firebase';
import type {
  CloudStorageProvider,
  MaskedGatewayConfig,
  PermissionKey,
  PlatformSettings,
  ServerPerformanceMetrics,
  StaffRole,
  StaffRoleRecord
} from '../../types';
import {
  ALL_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSION_LABELS,
  ROLE_DISPLAY
} from '../../lib/permissions';
import { downloadCsv, downloadJson } from '../../lib/csvExport';
import {
  buildRobotsTxt,
  buildSitemapEntries,
  buildXmlSitemap,
  resolveCanonicalBaseUrl
} from '../../lib/seo';
import { mergePublishedArticles } from '../../lib/seoContent';
import type { AuditWriteParams, ControlCenterData } from './ControlCenterTypes';

interface StaffAndSecurityPanelProps {
  section: 'staff' | 'audit' | 'settings' | 'security';
  user: User;
  data: ControlCenterData;
  onWriteAudit: (params: AuditWriteParams) => Promise<void>;
  onRefreshData: () => Promise<void>;
}

export function StaffAndSecurityPanel({
  section,
  user,
  data,
  onWriteAudit,
  onRefreshData
}: StaffAndSecurityPanelProps) {
  const { users, staffRoles, courses, enrollments, payments, auditLogs, settings, integrations, access } = data;

  // Staff assignment state
  const [selectedUserUid, setSelectedUserUid] = useState<string>('');
  const [staffEmailInput, setStaffEmailInput] = useState<string>('');
  const [staffNameInput, setStaffNameInput] = useState<string>('');
  const [assignedRole, setAssignedRole] = useState<Exclude<StaffRole, 'learner'>>('instructor');
  const [selectedPerms, setSelectedPerms] = useState<PermissionKey[]>(DEFAULT_ROLE_PERMISSIONS.instructor);
  const [assignedCourses, setAssignedCourses] = useState<string[]>(['challenge-28']);
  const [staffStatus, setStaffStatus] = useState<'active' | 'suspended'>('active');
  const [roleReason, setRoleReason] = useState('');
  const [staffBusy, setStaffBusy] = useState(false);
  const [staffMsg, setStaffMsg] = useState<string | null>(null);

  // Audit filter state
  const [auditSearch, setAuditSearch] = useState('');
  const [auditCollectionFilter, setAuditCollectionFilter] = useState('all');

  // Platform settings state
  const [platformName, setPlatformName] = useState(settings?.platformName ?? 'AI Education Rwanda');
  const [defaultLanguage, setDefaultLanguage] = useState<'en' | 'rw'>(settings?.defaultLanguage ?? 'en');
  const [allowSelfReg, setAllowSelfReg] = useState(settings?.allowSelfRegistration ?? true);
  const [maintenanceMode, setMaintenanceMode] = useState(settings?.maintenanceMode ?? false);
  const [enablePublicVerify, setEnablePublicVerify] = useState(settings?.enablePublicVerify ?? true);
  const [enableWaitlists, setEnableWaitlists] = useState(settings?.enableWaitlists ?? true);
  const [enableSupportTickets, setEnableSupportTickets] = useState(
    settings?.enableSupportTickets ?? true
  );
  const [enableCoupons, setEnableCoupons] = useState(settings?.enableCoupons ?? true);
  const [enableReferrals, setEnableReferrals] = useState(settings?.enableReferrals ?? true);
  const [referralDiscountPercent, setReferralDiscountPercent] = useState(
    settings?.referralDiscountPercent ?? 10
  );
  const [referralRewardRwf, setReferralRewardRwf] = useState(
    settings?.referralRewardRwf ?? 250
  );
  const [certOrgName, setCertOrgName] = useState(
    settings?.certificateOrgName ?? 'AI Education Rwanda'
  );
  const [certSigName, setCertSigName] = useState(
    settings?.certificateSignatoryName ?? 'Academic & Program Board'
  );
  const [certSigTitle, setCertSigTitle] = useState(
    settings?.certificateSignatoryTitle ?? 'Director of AI Education'
  );
  const [certMinQuiz, setCertMinQuiz] = useState(settings?.certificateMinQuizAvg ?? 70);
  const [certMinProj, setCertMinProj] = useState(settings?.certificateMinProjectScore ?? 70);
  const [siteBaseUrl, setSiteBaseUrl] = useState(
    settings?.siteBaseUrl ??
      (typeof window !== 'undefined' ? window.location.origin : 'https://ai.education.rw')
  );
  const [sitemapEnabled, setSitemapEnabled] = useState(settings?.sitemapEnabled ?? true);
  const [sitemapIncludeCourses, setSitemapIncludeCourses] = useState(
    settings?.sitemapIncludeCourses ?? true
  );
  const [sitemapIncludePaths, setSitemapIncludePaths] = useState(
    settings?.sitemapIncludePaths ?? true
  );
  const [sitemapIncludeProgrammes, setSitemapIncludeProgrammes] = useState(
    settings?.sitemapIncludeProgrammes ?? true
  );
  const [sitemapIncludeBilingual, setSitemapIncludeBilingual] = useState(
    settings?.sitemapIncludeBilingual ?? true
  );
  const [sitemapIncludeGuides, setSitemapIncludeGuides] = useState(
    settings?.sitemapIncludeGuides ?? true
  );
  const [robotsAllowIndexing, setRobotsAllowIndexing] = useState(
    settings?.robotsAllowIndexing ?? true
  );
  const [robotsDisallowPaths, setRobotsDisallowPaths] = useState(
    settings?.robotsDisallowPaths ?? '/admin\n/dashboard\n/api/'
  );
  const [robotsCustomRules, setRobotsCustomRules] = useState(settings?.robotsCustomRules ?? '');
  const [googleSiteVerification, setGoogleSiteVerification] = useState(
    settings?.googleSiteVerification ?? ''
  );
  const [gaMeasurementId, setGaMeasurementId] = useState(settings?.gaMeasurementId ?? '');
  const [crawlerPreviewTab, setCrawlerPreviewTab] = useState<'sitemap' | 'robots'>('sitemap');
  const [crawlerFeedback, setCrawlerFeedback] = useState<string | null>(null);
  const [settingsReason, setSettingsReason] = useState('');
  const [settingsBusy, setSettingsBusy] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!settings) return;
    if (settings.siteBaseUrl) setSiteBaseUrl(settings.siteBaseUrl);
    if (typeof settings.sitemapEnabled === 'boolean') setSitemapEnabled(settings.sitemapEnabled);
    if (typeof settings.sitemapIncludeCourses === 'boolean') {
      setSitemapIncludeCourses(settings.sitemapIncludeCourses);
    }
    if (typeof settings.sitemapIncludePaths === 'boolean') {
      setSitemapIncludePaths(settings.sitemapIncludePaths);
    }
    if (typeof settings.sitemapIncludeProgrammes === 'boolean') {
      setSitemapIncludeProgrammes(settings.sitemapIncludeProgrammes);
    }
    if (typeof settings.sitemapIncludeBilingual === 'boolean') {
      setSitemapIncludeBilingual(settings.sitemapIncludeBilingual);
    }
    if (typeof settings.sitemapIncludeGuides === 'boolean') {
      setSitemapIncludeGuides(settings.sitemapIncludeGuides);
    }
    if (typeof settings.robotsAllowIndexing === 'boolean') {
      setRobotsAllowIndexing(settings.robotsAllowIndexing);
    }
    if (typeof settings.robotsDisallowPaths === 'string') {
      setRobotsDisallowPaths(settings.robotsDisallowPaths);
    }
    if (typeof settings.robotsCustomRules === 'string') {
      setRobotsCustomRules(settings.robotsCustomRules);
    }
    if (typeof settings.googleSiteVerification === 'string') {
      setGoogleSiteVerification(settings.googleSiteVerification);
    }
    if (typeof settings.gaMeasurementId === 'string') {
      setGaMeasurementId(settings.gaMeasurementId);
    }
  }, [settings]);

  const draftCrawlerSettings = useMemo<Partial<PlatformSettings>>(
    () => ({
      ...(settings ?? {}),
      enablePublicVerify,
      siteBaseUrl: siteBaseUrl.trim() || undefined,
      sitemapEnabled,
      sitemapIncludeCourses,
      sitemapIncludePaths,
      sitemapIncludeProgrammes,
      sitemapIncludeBilingual,
      sitemapIncludeGuides,
      robotsAllowIndexing,
      robotsDisallowPaths,
      robotsCustomRules,
      googleSiteVerification: googleSiteVerification.trim() || undefined,
      gaMeasurementId: gaMeasurementId.trim() || undefined
    }),
    [
      settings,
      enablePublicVerify,
      siteBaseUrl,
      sitemapEnabled,
      sitemapIncludeCourses,
      sitemapIncludePaths,
      sitemapIncludeProgrammes,
      sitemapIncludeBilingual,
      sitemapIncludeGuides,
      robotsAllowIndexing,
      robotsDisallowPaths,
      robotsCustomRules,
      googleSiteVerification,
      gaMeasurementId
    ]
  );

  const runtimeOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://ai.education.rw';
  const normalizedBaseUrl = resolveCanonicalBaseUrl(siteBaseUrl, runtimeOrigin);

  const publishedArticlesForSitemap = useMemo(
    () => mergePublishedArticles(data.seoArticles || [], true),
    [data.seoArticles]
  );

  const sitemapEntries = useMemo(
    () =>
      buildSitemapEntries({
        baseUrl: normalizedBaseUrl,
        settings: draftCrawlerSettings,
        courses,
        learningPaths: data.learningPaths,
        programmes: data.programmes,
        seoPages: data.seoPages,
        articles: publishedArticlesForSitemap
      }),
    [
      normalizedBaseUrl,
      draftCrawlerSettings,
      courses,
      data.learningPaths,
      data.programmes,
      data.seoPages,
      publishedArticlesForSitemap
    ]
  );

  const generatedXmlSitemap = useMemo(
    () =>
      buildXmlSitemap({
        baseUrl: normalizedBaseUrl,
        settings: draftCrawlerSettings,
        courses,
        learningPaths: data.learningPaths,
        programmes: data.programmes,
        seoPages: data.seoPages,
        articles: publishedArticlesForSitemap
      }),
    [
      normalizedBaseUrl,
      draftCrawlerSettings,
      courses,
      data.learningPaths,
      data.programmes,
      data.seoPages,
      publishedArticlesForSitemap
    ]
  );

  const generatedRobotsTxt = useMemo(
    () =>
      buildRobotsTxt({
        baseUrl: normalizedBaseUrl,
        settings: draftCrawlerSettings
      }),
    [normalizedBaseUrl, draftCrawlerSettings]
  );

  // Superadmin Encrypted Gateway Vault + Performance Metrics state
  const [gatewayMasked, setGatewayMasked] = useState<MaskedGatewayConfig | null>(null);
  const [activeGatewayTab, setActiveGatewayTab] = useState<'momo' | 'airtel' | 'email' | 'sms' | 'cloud_storage'>('momo');
  const [gatewayBusy, setGatewayBusy] = useState(false);
  const [gatewayTestMsg, setGatewayTestMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [gatewaySaveMsg, setGatewaySaveMsg] = useState<string | null>(null);

  // MTN MoMo draft fields (secret inputs remain empty unless user enters new secrets)
  const [momoEnabled, setMomoEnabled] = useState(false);
  const [momoEnv, setMomoEnv] = useState<'sandbox' | 'production'>('sandbox');
  const [momoCurrency, setMomoCurrency] = useState<'RWF' | 'EUR'>('RWF');
  const [momoMerchantMsisdn, setMomoMerchantMsisdn] = useState('');
  const [momoApiUser, setMomoApiUser] = useState('');
  const [momoApiKey, setMomoApiKey] = useState('');
  const [momoSubKey, setMomoSubKey] = useState('');
  const [momoCallbackSecret, setMomoCallbackSecret] = useState('');

  // Airtel Money draft fields
  const [airtelEnabled, setAirtelEnabled] = useState(false);
  const [airtelEnv, setAirtelEnv] = useState<'sandbox' | 'production'>('sandbox');
  const [airtelClientId, setAirtelClientId] = useState('');
  const [airtelClientSecret, setAirtelClientSecret] = useState('');
  const [airtelCallbackSecret, setAirtelCallbackSecret] = useState('');

  // Email draft fields
  const [emailEnabled, setEmailEnabled] = useState(false);
  const [emailProvider, setEmailProvider] = useState<'resend' | 'smtp'>('resend');
  const [emailFrom, setEmailFrom] = useState('noreply@aieducation.rw');
  const [emailApiKey, setEmailApiKey] = useState('');
  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState(587);
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPass, setSmtpPass] = useState('');
  const [testEmailRecipient, setTestEmailRecipient] = useState('');

  // SMS draft fields
  const [smsEnabled, setSmsEnabled] = useState(false);
  const [smsProvider, setSmsProvider] = useState<'africastalking' | 'twilio' | 'custom'>('africastalking');
  const [smsSenderId, setSmsSenderId] = useState('AIEDU_RW');
  const [smsUsername, setSmsUsername] = useState('');
  const [smsApiKey, setSmsApiKey] = useState('');
  const [testSmsRecipient, setTestSmsRecipient] = useState('');

  // Cloud Storage & Video Streaming draft fields
  const [storageEnabled, setStorageEnabled] = useState(true);
  const [storageProvider, setStorageProvider] = useState<CloudStorageProvider>('server_stream');
  const [s3Endpoint, setS3Endpoint] = useState('');
  const [s3Region, setS3Region] = useState('auto');
  const [s3Bucket, setS3Bucket] = useState('');
  const [s3PublicBaseUrl, setS3PublicBaseUrl] = useState('');
  const [s3ForcePathStyle, setS3ForcePathStyle] = useState(true);
  const [signedUrlTtlSeconds, setSignedUrlTtlSeconds] = useState(7200);
  const [s3AccessKeyId, setS3AccessKeyId] = useState('');
  const [s3SecretAccessKey, setS3SecretAccessKey] = useState('');

  // Server performance & concurrency telemetry
  const [metrics, setMetrics] = useState<ServerPerformanceMetrics | null>(null);
  const [metricsLoading, setMetricsLoading] = useState(false);
  const [metricsError, setMetricsError] = useState<string | null>(null);

  const loadSuperadminServerPanels = useCallback(async () => {
    if (!access.isSuperadmin || section !== 'settings') return;
    setMetricsLoading(true);
    setMetricsError(null);
    try {
      const token = await user.getIdToken();
      const headers = { Authorization: `Bearer ${token}` };
      const [intRes, metRes] = await Promise.all([
        fetch('/api/admin/integrations', { headers }),
        fetch('/api/admin/metrics', { headers })
      ]);
      if (intRes.ok) {
        const cfg = (await intRes.json()) as MaskedGatewayConfig;
        setGatewayMasked(cfg);
        setMomoEnabled(cfg.momo.enabled);
        setMomoEnv(cfg.momo.environment);
        setMomoCurrency(cfg.momo.targetCurrency);
        setMomoMerchantMsisdn(cfg.momo.merchantMsisdn);
        setAirtelEnabled(cfg.airtel.enabled);
        setAirtelEnv(cfg.airtel.environment);
        setEmailEnabled(cfg.email.enabled);
        setEmailProvider(cfg.email.provider);
        setEmailFrom(cfg.email.fromEmail);
        setSmtpHost(cfg.email.smtpHost);
        setSmtpPort(cfg.email.smtpPort || 587);
        setSmsEnabled(cfg.sms.enabled);
        setSmsProvider(cfg.sms.provider);
        setSmsSenderId(cfg.sms.senderId);
        setSmsUsername(cfg.sms.username);
        if (cfg.cloudStorage) {
          setStorageEnabled(cfg.cloudStorage.enabled);
          setStorageProvider(cfg.cloudStorage.provider);
          setS3Endpoint(cfg.cloudStorage.s3Endpoint);
          setS3Region(cfg.cloudStorage.s3Region || 'auto');
          setS3Bucket(cfg.cloudStorage.s3Bucket);
          setS3PublicBaseUrl(cfg.cloudStorage.s3PublicBaseUrl);
          setS3ForcePathStyle(Boolean(cfg.cloudStorage.s3ForcePathStyle));
          setSignedUrlTtlSeconds(cfg.cloudStorage.signedUrlTtlSeconds || 7200);
        }
      }
      if (metRes.ok) {
        setMetrics((await metRes.json()) as ServerPerformanceMetrics);
      } else {
        setMetricsError('Unable to fetch live server metrics.');
      }
    } catch {
      setMetricsError('Server metrics unavailable.');
    } finally {
      setMetricsLoading(false);
    }
  }, [access.isSuperadmin, section, user]);

  useEffect(() => {
    void loadSuperadminServerPanels();
  }, [loadSuperadminServerPanels]);

  const handleSaveGatewayConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!access.isSuperadmin) return;
    setGatewayBusy(true);
    setGatewaySaveMsg(null);
    setGatewayTestMsg(null);

    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/admin/integrations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          momo: {
            enabled: momoEnabled,
            environment: momoEnv,
            targetCurrency: momoCurrency,
            merchantMsisdn: momoMerchantMsisdn,
            ...(momoApiUser.trim() ? { apiUser: momoApiUser.trim() } : {}),
            ...(momoApiKey.trim() ? { apiKey: momoApiKey.trim() } : {}),
            ...(momoSubKey.trim() ? { subscriptionKey: momoSubKey.trim() } : {}),
            ...(momoCallbackSecret.trim() ? { callbackSecret: momoCallbackSecret.trim() } : {})
          },
          airtel: {
            enabled: airtelEnabled,
            environment: airtelEnv,
            ...(airtelClientId.trim() ? { clientId: airtelClientId.trim() } : {}),
            ...(airtelClientSecret.trim() ? { clientSecret: airtelClientSecret.trim() } : {}),
            ...(airtelCallbackSecret.trim() ? { callbackSecret: airtelCallbackSecret.trim() } : {})
          },
          email: {
            enabled: emailEnabled,
            provider: emailProvider,
            fromEmail: emailFrom,
            smtpHost,
            smtpPort: Number(smtpPort) || 587,
            ...(emailApiKey.trim() ? { apiKey: emailApiKey.trim() } : {}),
            ...(smtpUser.trim() ? { smtpUser: smtpUser.trim() } : {}),
            ...(smtpPass.trim() ? { smtpPass: smtpPass.trim() } : {})
          },
          sms: {
            enabled: smsEnabled,
            provider: smsProvider,
            senderId: smsSenderId,
            username: smsUsername,
            ...(smsApiKey.trim() ? { apiKey: smsApiKey.trim() } : {})
          },
          cloudStorage: {
            enabled: storageEnabled,
            provider: storageProvider,
            s3Endpoint: s3Endpoint.trim(),
            s3Region: s3Region.trim() || 'auto',
            s3Bucket: s3Bucket.trim(),
            s3PublicBaseUrl: s3PublicBaseUrl.trim(),
            s3ForcePathStyle,
            signedUrlTtlSeconds: Number(signedUrlTtlSeconds) || 7200,
            ...(s3AccessKeyId.trim() ? { s3AccessKeyId: s3AccessKeyId.trim() } : {}),
            ...(s3SecretAccessKey.trim() ? { s3SecretAccessKey: s3SecretAccessKey.trim() } : {})
          }
        })
      });

      const json = await res.json();
      if (!res.ok) {
        setGatewaySaveMsg(json.error || 'Could not save gateway credentials.');
      } else {
        setGatewayMasked(json.config as MaskedGatewayConfig);
        setMomoApiUser('');
        setMomoApiKey('');
        setMomoSubKey('');
        setMomoCallbackSecret('');
        setAirtelClientId('');
        setAirtelClientSecret('');
        setAirtelCallbackSecret('');
        setEmailApiKey('');
        setSmtpUser('');
        setSmtpPass('');
        setSmsApiKey('');
        setS3AccessKeyId('');
        setS3SecretAccessKey('');

        await setDoc(
          doc(db, 'platformSettings', 'public'),
          {
            id: 'public',
            platformName: platformName.trim() || 'AI Education Rwanda',
            defaultLanguage,
            allowSelfRegistration: allowSelfReg,
            maintenanceMode,
            momoIntegrationActive: Boolean(json.status?.momoActive),
            airtelIntegrationActive: Boolean(json.status?.airtelActive),
            emailProviderActive: Boolean(json.status?.emailActive),
            smsProviderActive: Boolean(json.status?.smsActive),
            updatedBy: user.email || user.uid,
            updatedAt: serverTimestamp()
          },
          { merge: true }
        );

        await onWriteAudit({
          action: 'UPDATE_GATEWAY_CREDENTIALS',
          targetCollection: 'platformSettings',
          targetId: 'gateway_vault',
          newState: `momo=${Boolean(json.status?.momoActive)}, airtel=${Boolean(json.status?.airtelActive)}, email=${Boolean(json.status?.emailActive)}`,
          reason: 'Superadmin encrypted gateway vault update',
          summary: `Updated encrypted gateway configuration (${activeGatewayTab})`
        });

        setGatewaySaveMsg('Encrypted gateway credentials saved cleanly on server.');
        await onRefreshData();
      }
    } catch {
      setGatewaySaveMsg('Failed to communicate with server gateway vault.');
    } finally {
      setGatewayBusy(false);
    }
  };

  const handleTestGateway = async (target: 'momo' | 'airtel' | 'email' | 'sms' | 'cloud_storage') => {
    setGatewayBusy(true);
    setGatewayTestMsg(null);
    const testRecipient =
      target === 'email'
        ? testEmailRecipient.trim() || undefined
        : target === 'sms'
          ? testSmsRecipient.trim() || undefined
          : undefined;
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/admin/integrations/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ target, ...(testRecipient ? { testRecipient } : {}) })
      });
      const json = (await res.json()) as { ok?: boolean; message?: string };
      setGatewayTestMsg({
        ok: Boolean(json.ok),
        text: json.message || 'Test completed.'
      });
    } catch {
      setGatewayTestMsg({ ok: false, text: 'Connection test failed.' });
    } finally {
      setGatewayBusy(false);
    }
  };

  const handlePickExistingUser = (uid: string) => {
    setSelectedUserUid(uid);
    const u = users.find((x) => x.uid === uid);
    if (u) {
      setStaffEmailInput(u.email);
      setStaffNameInput(u.displayName);
      const existingRole = staffRoles.find((r) => r.uid === uid);
      if (existingRole) {
        setAssignedRole(existingRole.role);
        setSelectedPerms(existingRole.permissions);
        setAssignedCourses(existingRole.assignedCourseIds);
        setStaffStatus(existingRole.status);
      } else {
        const nextRole: Exclude<StaffRole, 'learner'> =
          u.role === 'learner' ? 'instructor' : u.role;
        setAssignedRole(nextRole);
        setSelectedPerms(DEFAULT_ROLE_PERMISSIONS[nextRole]);
        setAssignedCourses(['challenge-28']);
        setStaffStatus('active');
      }
    }
  };

  const handleSaveStaffRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!access.isSuperadmin) return;
    const uid = selectedUserUid.trim();
    if (!uid) {
      setStaffMsg('Select an existing registered user account from the dropdown first.');
      return;
    }
    if (
      isBootstrappedSuperadminEmail(staffEmailInput) &&
      (assignedRole !== 'superadmin' || staffStatus !== 'active')
    ) {
      setStaffMsg(
        'Protected Founder Superadmin accounts cannot be downgraded or suspended.'
      );
      return;
    }

    setStaffBusy(true);
    setStaffMsg(null);
    const prevRecord = staffRoles.find((r) => r.uid === uid);
    const prevRole = prevRecord?.role ?? users.find((u) => u.uid === uid)?.role ?? 'learner';

    try {
      const batch = writeBatch(db);
      const staffDoc: Omit<StaffRoleRecord, 'createdAt' | 'updatedAt'> = {
        uid,
        email: staffEmailInput.trim(),
        displayName: staffNameInput.trim() || 'Staff Member',
        role: assignedRole,
        permissions: assignedRole === 'superadmin' ? ALL_PERMISSIONS : selectedPerms,
        assignedCourseIds: assignedCourses,
        status: staffStatus,
        updatedBy: user.email || user.uid
      };

      batch.set(doc(db, 'staffRoles', uid), {
        ...staffDoc,
        createdAt: prevRecord?.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      const targetUser = users.find((u) => u.uid === uid);
      if (targetUser) {
        batch.set(
          doc(db, 'users', uid),
          {
            role: assignedRole,
            updatedAt: serverTimestamp()
          },
          { merge: true }
        );
      }

      await batch.commit();

      await onWriteAudit({
        action: 'ASSIGN_STAFF_ROLE',
        targetCollection: 'staffRoles',
        targetId: uid,
        previousState: `${prevRole} (${prevRecord?.status ?? 'none'})`,
        newState: `${assignedRole} (${staffStatus})`,
        reason: roleReason.trim() || 'Superadmin staff permission assignment',
        summary: `Assigned ${assignedRole} role to ${staffEmailInput} (${selectedPerms.length} permissions)`
      });

      setRoleReason('');
      setStaffMsg(`Saved role ${assignedRole} for ${staffEmailInput}.`);
      await onRefreshData();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `staffRoles/${uid}`);
    } finally {
      setStaffBusy(false);
    }
  };

  const savePlatformSettingsToFirestore = async (reasonOverride?: string) => {
    if (!access.isSuperadmin) return;
    setSettingsBusy(true);
    setSettingsMsg(null);
    setCrawlerFeedback(null);

    try {
      const cleanBaseUrl = resolveCanonicalBaseUrl(siteBaseUrl, runtimeOrigin).slice(0, 240);
      const payload: PlatformSettings = {
        id: 'public',
        platformName: platformName.trim() || 'AI Education Rwanda',
        defaultLanguage,
        allowSelfRegistration: allowSelfReg,
        maintenanceMode,
        momoIntegrationActive: integrations.momoActive,
        airtelIntegrationActive: integrations.airtelActive,
        emailProviderActive: integrations.emailActive,
        smsProviderActive: integrations.smsActive,
        enablePublicVerify,
        enableWaitlists,
        enableSupportTickets,
        enableCoupons,
        enableReferrals,
        referralDiscountPercent: Math.max(0, Math.min(50, Number(referralDiscountPercent) || 0)),
        referralRewardRwf: Math.max(0, Math.min(50000, Number(referralRewardRwf) || 0)),
        certificateOrgName: certOrgName.trim() || 'AI Education Rwanda',
        certificateSignatoryName: certSigName.trim() || 'Academic & Program Board',
        certificateSignatoryTitle: certSigTitle.trim() || 'Director of AI Education',
        certificateMinQuizAvg: Number(certMinQuiz),
        certificateMinProjectScore: Number(certMinProj),
        siteBaseUrl: cleanBaseUrl,
        sitemapEnabled,
        sitemapIncludeCourses,
        sitemapIncludePaths,
        sitemapIncludeProgrammes,
        sitemapIncludeBilingual,
        sitemapIncludeGuides,
        robotsAllowIndexing,
        robotsDisallowPaths: robotsDisallowPaths.trim().slice(0, 1000),
        robotsCustomRules: robotsCustomRules.trim().slice(0, 1500),
        googleSiteVerification: googleSiteVerification.trim().slice(0, 120),
        gaMeasurementId: gaMeasurementId.trim().slice(0, 40),
        updatedBy: user.email || user.uid
      };

      await setDoc(doc(db, 'platformSettings', 'public'), {
        ...payload,
        updatedAt: serverTimestamp()
      });

      await onWriteAudit({
        action: 'UPDATE_PLATFORM_SETTINGS',
        targetCollection: 'platformSettings',
        targetId: 'public',
        previousState: settings
          ? `lang=${settings.defaultLanguage}, sitemap=${settings.sitemapEnabled !== false}, index=${settings.robotsAllowIndexing !== false}`
          : 'default',
        newState: `lang=${defaultLanguage}, sitemap=${sitemapEnabled}, index=${robotsAllowIndexing}`,
        reason: reasonOverride || settingsReason.trim() || 'Platform & SEO crawler configuration update',
        summary: `Updated platform settings & crawler config (${platformName})`
      });

      setSettingsReason('');
      setSettingsMsg('Platform settings saved to Firestore.');
      setCrawlerFeedback('Sitemap & robots.txt configuration saved. Live endpoints updated.');
      await onRefreshData();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'platformSettings/public');
    } finally {
      setSettingsBusy(false);
    }
  };

  const handleSavePlatformSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await savePlatformSettingsToFirestore();
  };

  if (section === 'staff') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 bg-white border border-black/[0.08] rounded-2xl p-6 space-y-5">
          <div>
            <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#0D0D0F]">
              Assign Staff Role & Granular Permissions
            </h2>
            <p className="text-[15px] text-[#5D5D66] mt-1">
              Only Superadmin can grant, modify, or suspend staff roles. Learners cannot self-elevate.
            </p>
          </div>

          {!access.isSuperadmin ? (
            <div className="bg-[#F9F9FB] border border-black/[0.08] rounded-xl p-4 text-[15px] text-[#5D5D66]">
              Role assignment requires Superadmin privileges. You have read-only access to the staff directory.
            </div>
          ) : (
            <form onSubmit={handleSaveStaffRole} className="space-y-4">
              <div>
                <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                  Select Registered User Account
                </label>
                <select
                  value={selectedUserUid}
                  onChange={(e) => handlePickExistingUser(e.target.value)}
                  className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg bg-white"
                >
                  <option value="">-- Choose user --</option>
                  {users.map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.displayName} ({u.email}) — {u.role}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">Role</label>
                  <select
                    value={assignedRole}
                    onChange={(e) => {
                      const next = e.target.value as Exclude<StaffRole, 'learner'>;
                      setAssignedRole(next);
                      setSelectedPerms(DEFAULT_ROLE_PERMISSIONS[next]);
                    }}
                    className="w-full px-3 py-2 text-[15px] border border-black/15 rounded-lg bg-white"
                  >
                    {(
                      [
                        'superadmin',
                        'admin',
                        'course_manager',
                        'instructor',
                        'reviewer',
                        'support_staff'
                      ] as const
                    ).map((r) => (
                      <option key={r} value={r}>
                        {ROLE_DISPLAY[r].en}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">Status</label>
                  <select
                    value={staffStatus}
                    onChange={(e) => setStaffStatus(e.target.value as 'active' | 'suspended')}
                    className="w-full px-3 py-2 text-[15px] border border-black/15 rounded-lg bg-white"
                  >
                    <option value="active">Active</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[15px] font-medium text-[#0D0D0F] mb-2">
                  Granular Permissions ({selectedPerms.length} selected)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto admin-scroll p-3 border border-black/[0.08] rounded-xl bg-[#F9F9FB]">
                  {ALL_PERMISSIONS.map((perm) => {
                    const checked =
                      assignedRole === 'superadmin' || selectedPerms.includes(perm);
                    return (
                      <label
                        key={perm}
                        className="flex items-center gap-2 text-[15px] text-[#0D0D0F] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={assignedRole === 'superadmin'}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedPerms((prev) => Array.from(new Set([...prev, perm])));
                            } else {
                              setSelectedPerms((prev) => prev.filter((p) => p !== perm));
                            }
                          }}
                        />
                        <span>{PERMISSION_LABELS[perm]}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-[15px] font-medium text-[#0D0D0F] mb-2">
                  Assigned Courses Scope
                </label>
                <div className="flex flex-wrap gap-2">
                  {courses.map((c) => {
                    const active = assignedCourses.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() =>
                          setAssignedCourses((prev) =>
                            active ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                          )
                        }
                        className={`px-3 py-1.5 text-[15px] rounded-lg border ${
                          active
                            ? 'bg-[#0D0D0F] text-white border-[#0D0D0F]'
                            : 'bg-white text-[#5D5D66] border-black/15'
                        }`}
                      >
                        {c.code}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                  Reason for Assignment (recorded in Audit Log)
                </label>
                <input
                  type="text"
                  value={roleReason}
                  onChange={(e) => setRoleReason(e.target.value)}
                  placeholder="e.g. Onboarding instructor for Week 2 cohort"
                  className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                />
              </div>

              {staffMsg && <p className="text-[15px] text-[#0D7A5F] font-medium">{staffMsg}</p>}

              <button
                type="submit"
                disabled={staffBusy}
                className="w-full px-4 py-2.5 text-[15px] font-medium text-white bg-[#0D0D0F] rounded-lg"
              >
                {staffBusy ? 'Saving...' : 'Save Staff Role & Permissions'}
              </button>
            </form>
          )}
        </div>

        <div className="lg:col-span-6 bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4">
          <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#0D0D0F]">
            Active Staff & Role Matrix
          </h2>
          <div className="bg-[#F2FBF8] border border-[#0D7A5F]/20 rounded-xl p-4 space-y-1.5 text-[15px]">
            <p className="font-semibold tracking-wide text-[#0D7A5F] uppercase text-sm">
              Protected Founder Superadmins
            </p>
            {BOOTSTRAPPED_SUPERADMIN_EMAILS.map((adminEmail) => (
              <p key={adminEmail} className="font-mono text-sm text-[#0D0D0F]">
                {adminEmail} · Full Platform Governance
              </p>
            ))}
          </div>
          {staffRoles.length === 0 ? (
            <div className="bg-[#F9F9FB] border border-black/[0.06] rounded-xl p-5 text-[15px] text-[#5D5D66]">
              No delegated team members assigned yet. Assign team members using the form.
            </div>
          ) : (
            <div className="divide-y divide-black/[0.06]">
              {staffRoles.map((sr) => (
                <div key={sr.uid} className="py-3.5 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[15px] font-medium text-[#0D0D0F]">
                      {sr.displayName} · <span className="font-mono text-sm">{sr.email}</span>
                    </p>
                    <span className="text-sm font-semibold uppercase text-[#0D7A5F]">
                      {sr.role} ({sr.status})
                    </span>
                  </div>
                  <p className="text-[15px] text-[#5D5D66]">
                    {sr.permissions.length} permission(s) · Courses:{' '}
                    {sr.assignedCourseIds.length > 0 ? sr.assignedCourseIds.join(', ') : 'All'}
                  </p>
                </div>
              ))}
            </div>
          )}

          <div className="pt-4 border-t border-black/[0.08]">
            <h3 className="text-[18px] sm:text-[20px] font-bold tracking-[-0.015em] leading-[1.3] font-display text-[#0D0D0F] mb-2">7-Role Definitions</h3>
            <div className="space-y-1.5 text-[15px] text-[#5D5D66]">
              {(Object.keys(ROLE_DISPLAY) as StaffRole[]).map((roleKey) => (
                <p key={roleKey}>
                  <strong className="text-[#0D0D0F]">{ROLE_DISPLAY[roleKey].en}:</strong>{' '}
                  {ROLE_DISPLAY[roleKey].description}
                </p>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'audit') {
    const collections = Array.from(new Set(auditLogs.map((l) => l.targetCollection)));
    const filteredLogs = auditLogs.filter((l) => {
      const matchesCollection =
        auditCollectionFilter === 'all' || l.targetCollection === auditCollectionFilter;
      const q = auditSearch.trim().toLowerCase();
      const matchesQ =
        !q ||
        l.action.toLowerCase().includes(q) ||
        l.actorEmail.toLowerCase().includes(q) ||
        l.summary.toLowerCase().includes(q) ||
        (l.reason ?? '').toLowerCase().includes(q);
      return matchesCollection && matchesQ;
    });

    return (
      <div className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#0D0D0F]">
              Immutable Audit Logs
            </h2>
            <p className="text-[15px] text-[#5D5D66]">
              {access.isSuperadmin
                ? 'Superadmin Global Oversight: all role assignments, suspensions, access grants, payment verifications, and refunds.'
                : 'Row-Level Security Active: showing only actions performed by your account.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                `ai-education-rwanda-audit-logs-${Date.now()}.csv`,
                ['ID', 'Actor', 'Role', 'Action', 'Collection', 'Target ID', 'Previous', 'New', 'Reason', 'Summary'],
                filteredLogs.map((l) => [
                  l.id,
                  l.actorEmail,
                  l.actorRole ?? '',
                  l.action,
                  l.targetCollection,
                  l.targetId,
                  l.previousState ?? '',
                  l.newState ?? '',
                  l.reason ?? '',
                  l.summary
                ])
              )
            }
            className="px-4 py-2 text-[15px] font-medium border border-black/15 rounded-lg hover:border-black/30 whitespace-nowrap shrink-0"
          >
            Export Audit CSV
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="search"
            value={auditSearch}
            onChange={(e) => setAuditSearch(e.target.value)}
            placeholder="Filter by actor email, action, or reason..."
            className="flex-1 px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
          />
          <select
            value={auditCollectionFilter}
            onChange={(e) => setAuditCollectionFilter(e.target.value)}
            className="px-3.5 py-2 text-[15px] border border-black/15 rounded-lg bg-white"
          >
            <option value="all">All Collections</option>
            {collections.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[15px] border-collapse">
            <thead>
              <tr className="border-b border-black/[0.08] text-sm text-[#5D5D66]">
                <th className="py-2.5 pr-4 font-medium">Action</th>
                <th className="py-2.5 pr-4 font-medium">Actor</th>
                <th className="py-2.5 pr-4 font-medium">Target</th>
                <th className="py-2.5 pr-4 font-medium">State Transition</th>
                <th className="py-2.5 pr-4 font-medium">Reason & Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[#5D5D66]">
                    No audit records match the current filter.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="align-top">
                    <td className="py-3 pr-4 font-mono text-sm font-medium text-[#0D0D0F] whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="py-3 pr-4 text-[#5D5D66]">
                      <div>{log.actorEmail}</div>
                      {log.actorRole && (
                        <div className="text-sm font-medium">{log.actorRole}</div>
                      )}
                    </td>
                    <td className="py-3 pr-4 font-mono text-sm text-[#5D5D66]">
                      {log.targetCollection}/{log.targetId}
                    </td>
                    <td className="py-3 pr-4 font-mono text-sm text-[#0D0D0F]">
                      {log.previousState || log.newState
                        ? `${log.previousState ?? '—'} -> ${log.newState ?? '—'}`
                        : '—'}
                    </td>
                    <td className="py-3 pr-4 text-[#5D5D66]">
                      <div className="text-[#0D0D0F]">{log.summary}</div>
                      {log.reason && <div className="text-sm mt-0.5">Reason: {log.reason}</div>}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {data.pagination?.auditLogs.hasMore && data.onLoadMore && (
          <div className="pt-4 border-t border-black/[0.06] flex items-center justify-between text-[15px]">
            <span className="text-[#5D5D66]">
              Showing {auditLogs.length} audit events
            </span>
            <button
              type="button"
              disabled={data.pagination.auditLogs.loadingMore}
              onClick={() => data.onLoadMore?.('auditLogs')}
              className="px-4 py-2 font-medium border border-black/15 rounded-lg hover:border-black/35 disabled:opacity-50"
            >
              {data.pagination.auditLogs.loadingMore ? 'Loading...' : 'Load Older Audit Logs'}
            </button>
          </div>
        )}
      </div>
    );
  }

  if (section === 'settings') {
    const advisory = metrics?.firebaseTierAdvisory;
    const webhookUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/api/webhooks/momo`
        : '/api/webhooks/momo';

    return (
      <div className="space-y-8">
        {/* LIVE PERFORMANCE & BLAZE UPGRADE DECISION MONITOR (SUPERADMIN ONLY) */}
        <div className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold tracking-wide text-[#0D7A5F] uppercase">
                Capacity & Infrastructure Telemetry
              </p>
              <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#0D0D0F]">
                Live Performance Monitor & Firebase Upgrade Advisory
              </h2>
              <p className="text-[15px] text-[#5D5D66] mt-0.5">
                Real-time concurrency, response latency, rate-limit activity, and Blaze plan guidance so you decide when to upgrade.
              </p>
            </div>
            <button
              type="button"
              disabled={metricsLoading}
              onClick={() => loadSuperadminServerPanels()}
              className="px-4 py-2 text-[15px] font-medium border border-black/15 rounded-lg hover:border-black/35"
            >
              {metricsLoading ? 'Refreshing...' : 'Refresh Live Metrics'}
            </button>
          </div>

          {metricsError && <p className="text-[15px] text-[#DC2626]">{metricsError}</p>}

          {metrics && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-[#F9F9FB] border border-black/[0.06] rounded-xl p-4">
                  <p className="text-[15px] text-[#5D5D66]">Active / Peak Concurrent</p>
                  <p className="text-xl font-display font-semibold tabular-nums text-[#0D0D0F] mt-1">
                    {metrics.concurrency.inFlight} / {metrics.concurrency.peakConcurrent}
                  </p>
                  <p className="text-sm text-[#0D7A5F] mt-0.5 tabular-nums">
                    Uptime {Math.floor(metrics.uptimeSeconds / 60)}m {metrics.uptimeSeconds % 60}s
                  </p>
                </div>
                <div className="bg-[#F9F9FB] border border-black/[0.06] rounded-xl p-4">
                  <p className="text-[15px] text-[#5D5D66]">Latency (p50 / p95)</p>
                  <p className="text-xl font-display font-semibold tabular-nums text-[#0D0D0F] mt-1">
                    {metrics.latencyMs.p50}ms / {metrics.latencyMs.p95}ms
                  </p>
                  <p className="text-sm text-[#5D5D66] mt-0.5 tabular-nums">
                    Avg {metrics.latencyMs.avg}ms ({metrics.latencyMs.samples} samples)
                  </p>
                </div>
                <div className="bg-[#F9F9FB] border border-black/[0.06] rounded-xl p-4">
                  <p className="text-[15px] text-[#5D5D66]">Requests & Rate Limits</p>
                  <p className="text-xl font-display font-semibold tabular-nums text-[#0D0D0F] mt-1">
                    {metrics.traffic.totalRequests.toLocaleString()}
                  </p>
                  <p className="text-sm text-[#5D5D66] mt-0.5 tabular-nums">
                    5xx: {metrics.traffic.totalErrors5xx} · 429 blocked: {metrics.traffic.rateLimited429}
                  </p>
                </div>
                <div className="bg-[#F9F9FB] border border-black/[0.06] rounded-xl p-4">
                  <p className="text-[15px] text-[#5D5D66]">Server Memory & Ledger</p>
                  <p className="text-xl font-display font-semibold tabular-nums text-[#0D0D0F] mt-1">
                    {metrics.memoryMb.heapUsed} / {metrics.memoryMb.rss} MB
                  </p>
                  <p className="text-sm text-[#5D5D66] mt-0.5 tabular-nums">
                    Ledger: {metrics.ledger.paymentCount} tx ({metrics.ledger.pendingCount} pending)
                  </p>
                </div>
              </div>

              {advisory && (
                <div
                  className={`rounded-xl p-4 border text-[15px] space-y-1 ${
                    advisory.status === 'upgrade_recommended'
                      ? 'bg-[#FEF2F2] border-[#DC2626]/25 text-[#0D0D0F]'
                      : advisory.status === 'watch'
                        ? 'bg-[#FFFBEB] border-[#D97706]/30 text-[#0D0D0F]'
                        : 'bg-[#F2FBF8] border-[#0D7A5F]/25 text-[#0D0D0F]'
                  }`}
                >
                  <p className="font-semibold uppercase text-sm tracking-wide">
                    Capacity Status: {advisory.status.replace('_', ' ')} · Target: {metrics.concurrency.targetCapacityLabel}
                  </p>
                  <p>{advisory.recommendation}</p>
                  <p className="text-[#5D5D66]">{advisory.upgradeDecisionNote}</p>
                </div>
              )}
            </>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 bg-white border border-black/[0.08] rounded-2xl p-6 space-y-5">
            <div>
              <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#0D0D0F]">
                Platform Configuration
              </h2>
              <p className="text-[15px] text-[#5D5D66] mt-1">
                Controls registration policies, default language, and maintenance mode.
              </p>
            </div>

            <form onSubmit={handleSavePlatformSettings} className="space-y-4">
              <div>
                <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                  Platform Display Name
                </label>
                <input
                  type="text"
                  required
                  disabled={!access.isSuperadmin}
                  value={platformName}
                  onChange={(e) => setPlatformName(e.target.value)}
                  className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                  Default Public Language
                </label>
                <select
                  disabled={!access.isSuperadmin}
                  value={defaultLanguage}
                  onChange={(e) => setDefaultLanguage(e.target.value as 'en' | 'rw')}
                  className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg bg-white"
                >
                  <option value="en">English (en)</option>
                  <option value="rw">Kinyarwanda (rw)</option>
                </select>
              </div>

              <div className="space-y-2.5 pt-1">
                <label className="flex items-center gap-2.5 text-[15px] text-[#0D0D0F]">
                  <input
                    type="checkbox"
                    disabled={!access.isSuperadmin}
                    checked={allowSelfReg}
                    onChange={(e) => setAllowSelfReg(e.target.checked)}
                  />
                  <span>Allow new learner self-registration</span>
                </label>

                <label className="flex items-center gap-2.5 text-[15px] text-[#0D0D0F]">
                  <input
                    type="checkbox"
                    disabled={!access.isSuperadmin}
                    checked={maintenanceMode}
                    onChange={(e) => setMaintenanceMode(e.target.checked)}
                  />
                  <span>Enable public maintenance banner</span>
                </label>

                <label className="flex items-center gap-2.5 text-[15px] text-[#0D0D0F]">
                  <input
                    type="checkbox"
                    disabled={!access.isSuperadmin}
                    checked={enablePublicVerify}
                    onChange={(e) => setEnablePublicVerify(e.target.checked)}
                  />
                  <span>Enable public certificate verification portal</span>
                </label>

                <label className="flex items-center gap-2.5 text-[15px] text-[#0D0D0F]">
                  <input
                    type="checkbox"
                    disabled={!access.isSuperadmin}
                    checked={enableWaitlists}
                    onChange={(e) => setEnableWaitlists(e.target.checked)}
                  />
                  <span>Allow cohort waitlist signups for upcoming courses</span>
                </label>

                <label className="flex items-center gap-2.5 text-[15px] text-[#0D0D0F]">
                  <input
                    type="checkbox"
                    disabled={!access.isSuperadmin}
                    checked={enableSupportTickets}
                    onChange={(e) => setEnableSupportTickets(e.target.checked)}
                  />
                  <span>Enable Learner Support ticket system</span>
                </label>

                <label className="flex items-center gap-2.5 text-[15px] text-[#0D0D0F]">
                  <input
                    type="checkbox"
                    disabled={!access.isSuperadmin}
                    checked={enableCoupons}
                    onChange={(e) => setEnableCoupons(e.target.checked)}
                  />
                  <span>Allow promotional coupon codes at checkout</span>
                </label>

                <label className="flex items-center gap-2.5 text-[15px] text-[#0D0D0F]">
                  <input
                    type="checkbox"
                    disabled={!access.isSuperadmin}
                    checked={enableReferrals}
                    onChange={(e) => setEnableReferrals(e.target.checked)}
                  />
                  <span>Enable learner &amp; ambassador referral rewards programme</span>
                </label>
              </div>

              <div className="pt-4 border-t border-black/[0.08] space-y-3">
                <h3 className="text-[18px] sm:text-[20px] font-bold tracking-[-0.015em] leading-[1.3] font-display text-[#0D0D0F]">
                  Referral Programme Defaults
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                      Friend Discount (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      disabled={!access.isSuperadmin}
                      value={referralDiscountPercent}
                      onChange={(e) => setReferralDiscountPercent(Number(e.target.value))}
                      className="w-full px-3 py-2 text-[15px] font-mono border border-black/15 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                      Referrer Reward (RWF)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50000}
                      step={50}
                      disabled={!access.isSuperadmin}
                      value={referralRewardRwf}
                      onChange={(e) => setReferralRewardRwf(Number(e.target.value))}
                      className="w-full px-3 py-2 text-[15px] font-mono border border-black/15 rounded-lg"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-black/[0.08] space-y-3">
                <h3 className="text-[18px] sm:text-[20px] font-bold tracking-[-0.015em] leading-[1.3] font-display text-[#0D0D0F]">
                  Certificate Branding & Eligibility Rules
                </h3>
                <div>
                  <label className="block text-sm font-medium text-[#0D0D0F] mb-1">
                    Issuing Organization Name
                  </label>
                  <input
                    type="text"
                    disabled={!access.isSuperadmin}
                    value={certOrgName}
                    onChange={(e) => setCertOrgName(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm border border-black/15 rounded-lg"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-[#0D0D0F] mb-1">
                      Signatory Name
                    </label>
                    <input
                      type="text"
                      disabled={!access.isSuperadmin}
                      value={certSigName}
                      onChange={(e) => setCertSigName(e.target.value)}
                      className="w-full px-3 py-1.5 text-sm border border-black/15 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[#0D0D0F] mb-1">
                      Signatory Title
                    </label>
                    <input
                      type="text"
                      disabled={!access.isSuperadmin}
                      value={certSigTitle}
                      onChange={(e) => setCertSigTitle(e.target.value)}
                      className="w-full px-3 py-1.5 text-sm border border-black/15 rounded-lg"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-[#0D0D0F] mb-1">
                      Min Quiz Average (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      disabled={!access.isSuperadmin}
                      value={certMinQuiz}
                      onChange={(e) => setCertMinQuiz(Number(e.target.value))}
                      className="w-full px-3 py-1.5 text-sm font-mono border border-black/15 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[#0D0D0F] mb-1">
                      Min Approved Project (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      disabled={!access.isSuperadmin}
                      value={certMinProj}
                      onChange={(e) => setCertMinProj(Number(e.target.value))}
                      className="w-full px-3 py-1.5 text-sm font-mono border border-black/15 rounded-lg"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#0D0D0F] mb-1">
                  Change Reason
                </label>
                <input
                  type="text"
                  disabled={!access.isSuperadmin}
                  value={settingsReason}
                  onChange={(e) => setSettingsReason(e.target.value)}
                  placeholder="e.g. Opened cohort registration"
                  className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                />
              </div>

              {settingsMsg && <p className="text-sm text-[#0D7A5F] font-medium">{settingsMsg}</p>}

              {access.isSuperadmin && (
                <button
                  type="submit"
                  disabled={settingsBusy}
                  className="px-5 py-2.5 text-[15px] font-medium text-white bg-[#0D0D0F] rounded-lg"
                >
                  {settingsBusy ? 'Saving...' : 'Save Platform Settings'}
                </button>
              )}
            </form>
          </div>

          {/* SUPERADMIN ENCRYPTED GATEWAY CREDENTIALS VAULT */}
            <div className="lg:col-span-7 bg-white border border-black/[0.08] rounded-2xl p-6 space-y-5">
            <div>
              <p className="text-sm font-semibold tracking-wide text-[#0D7A5F] uppercase">
                AES-256-GCM Server-Side Vault
              </p>
              <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#0D0D0F]">
                Payment, Messaging &amp; Cloud Video Storage Keys
              </h2>
              <p className="text-[15px] text-[#5D5D66] mt-1">
                Configure MTN Mobile Money Rwanda, Airtel Money, Email, SMS, and S3-compatible Cloud Video storage credentials. Keys are encrypted on the server and never exposed to client browsers or Firestore.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5 p-1 bg-[#F4F5F7] rounded-xl">
              {(
                [
                  { id: 'momo', label: 'MTN MoMo', active: momoEnabled },
                  { id: 'airtel', label: 'Airtel Money', active: airtelEnabled },
                  { id: 'email', label: 'Email (SMTP/Resend)', active: emailEnabled },
                  { id: 'sms', label: 'SMS Gateway', active: smsEnabled },
                  {
                    id: 'cloud_storage',
                    label: 'Cloud Storage & Video',
                    active: storageEnabled || storageProvider === 'server_stream'
                  }
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveGatewayTab(item.id);
                    setGatewayTestMsg(null);
                    setGatewaySaveMsg(null);
                  }}
                  className={`px-3.5 py-2 text-[15px] font-medium rounded-lg transition-colors flex items-center gap-1.5 ${
                    activeGatewayTab === item.id
                      ? 'bg-white text-[#0D0D0F] shadow-xs'
                      : 'text-[#5D5D66] hover:text-[#0D0D0F]'
                  }`}
                >
                  <span>{item.label}</span>
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      item.active ? 'bg-[#0D7A5F]' : 'bg-black/20'
                    }`}
                  />
                </button>
              ))}
            </div>

            <form onSubmit={handleSaveGatewayConfig} className="space-y-4">
              {activeGatewayTab === 'momo' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between bg-[#F9F9FB] border border-black/[0.06] rounded-xl p-3.5 text-sm">
                    <div>
                      <p className="font-semibold text-[#0D0D0F]">MTN MoMo Collection API Status</p>
                      <p className="text-[#5D5D66] font-mono text-[15px]">
                        Source: {gatewayMasked?.momo.source || 'none'} · Configured:{' '}
                        {gatewayMasked?.momo.configured ? 'Yes' : 'Pending keys'}
                      </p>
                    </div>
                    <label className="flex items-center gap-2 font-medium text-[#0D0D0F]">
                      <input
                        type="checkbox"
                        checked={momoEnabled}
                        onChange={(e) => setMomoEnabled(e.target.checked)}
                      />
                      <span>Enable Live Dispatch</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-sm font-medium mb-1">Environment</label>
                      <select
                        value={momoEnv}
                        onChange={(e) => setMomoEnv(e.target.value as 'sandbox' | 'production')}
                        className="w-full px-3 py-2 text-sm border border-black/15 rounded-lg bg-white"
                      >
                        <option value="sandbox">Sandbox (Testing)</option>
                        <option value="production">Production (mtnrwanda)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">Target Currency</label>
                      <select
                        value={momoCurrency}
                        onChange={(e) => setMomoCurrency(e.target.value as 'RWF' | 'EUR')}
                        className="w-full px-3 py-2 text-sm border border-black/15 rounded-lg bg-white"
                      >
                        <option value="RWF">RWF (Production)</option>
                        <option value="EUR">EUR (Sandbox)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">Merchant MSISDN</label>
                      <input
                        type="text"
                        value={momoMerchantMsisdn}
                        onChange={(e) => setMomoMerchantMsisdn(e.target.value)}
                        placeholder="250788..."
                        className="w-full px-3 py-2 text-sm font-mono border border-black/15 rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium mb-1">
                        MTN API User (UUID){' '}
                        {gatewayMasked?.momo.apiUserMasked && (
                          <span className="font-mono text-[#0D7A5F]">
                            [{gatewayMasked.momo.apiUserMasked}]
                          </span>
                        )}
                      </label>
                      <input
                        type="password"
                        autoComplete="off"
                        value={momoApiUser}
                        onChange={(e) => setMomoApiUser(e.target.value)}
                        placeholder={
                          gatewayMasked?.momo.apiUserMasked
                            ? 'Leave blank to keep saved value'
                            : 'Enter X-Reference-Id UUID'
                        }
                        className="w-full px-3 py-2 text-sm font-mono border border-black/15 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">
                        MTN API Key{' '}
                        {gatewayMasked?.momo.apiKeyMasked && (
                          <span className="font-mono text-[#0D7A5F]">
                            [{gatewayMasked.momo.apiKeyMasked}]
                          </span>
                        )}
                      </label>
                      <input
                        type="password"
                        autoComplete="off"
                        value={momoApiKey}
                        onChange={(e) => setMomoApiKey(e.target.value)}
                        placeholder={
                          gatewayMasked?.momo.apiKeyMasked
                            ? 'Leave blank to keep saved key'
                            : 'Enter MTN API Key'
                        }
                        className="w-full px-3 py-2 text-sm font-mono border border-black/15 rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium mb-1">
                        Ocp-Apim-Subscription-Key{' '}
                        {gatewayMasked?.momo.subscriptionKeyMasked && (
                          <span className="font-mono text-[#0D7A5F]">
                            [{gatewayMasked.momo.subscriptionKeyMasked}]
                          </span>
                        )}
                      </label>
                      <input
                        type="password"
                        autoComplete="off"
                        value={momoSubKey}
                        onChange={(e) => setMomoSubKey(e.target.value)}
                        placeholder={
                          gatewayMasked?.momo.subscriptionKeyMasked
                            ? 'Leave blank to keep saved key'
                            : 'Primary Collection Subscription Key'
                        }
                        className="w-full px-3 py-2 text-sm font-mono border border-black/15 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">
                        Webhook Callback Secret{' '}
                        {gatewayMasked?.momo.callbackSecretMasked && (
                          <span className="font-mono text-[#0D7A5F]">
                            [{gatewayMasked.momo.callbackSecretMasked}]
                          </span>
                        )}
                      </label>
                      <input
                        type="password"
                        autoComplete="off"
                        value={momoCallbackSecret}
                        onChange={(e) => setMomoCallbackSecret(e.target.value)}
                        placeholder="Optional webhook verification secret"
                        className="w-full px-3 py-2 text-sm font-mono border border-black/15 rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="bg-[#F9F9FB] border border-black/[0.06] rounded-xl p-3 text-[15px] text-[#5D5D66]">
                    <strong className="text-[#0D0D0F]">Callback URL for MTN Developer Portal: </strong>
                    <span className="font-mono select-all text-[#0D0D0F]">{webhookUrl}</span>
                  </div>
                </div>
              )}

              {activeGatewayTab === 'airtel' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between bg-[#F9F9FB] border border-black/[0.06] rounded-xl p-3.5 text-sm">
                    <div>
                      <p className="font-semibold text-[#0D0D0F]">Airtel Money Rwanda API</p>
                      <p className="text-[#5D5D66] font-mono text-[15px]">
                        Configured: {gatewayMasked?.airtel.configured ? 'Yes' : 'Pending keys'}
                      </p>
                    </div>
                    <label className="flex items-center gap-2 font-medium text-[#0D0D0F]">
                      <input
                        type="checkbox"
                        checked={airtelEnabled}
                        onChange={(e) => setAirtelEnabled(e.target.checked)}
                      />
                      <span>Enable Airtel Gateway</span>
                    </label>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">Environment</label>
                    <select
                      value={airtelEnv}
                      onChange={(e) => setAirtelEnv(e.target.value as 'sandbox' | 'production')}
                      className="w-full px-3 py-2 text-sm border border-black/15 rounded-lg bg-white"
                    >
                      <option value="sandbox">Sandbox</option>
                      <option value="production">Production</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium mb-1">
                        Client ID{' '}
                        {gatewayMasked?.airtel.clientIdMasked && (
                          <span className="font-mono text-[#0D7A5F]">
                            [{gatewayMasked.airtel.clientIdMasked}]
                          </span>
                        )}
                      </label>
                      <input
                        type="password"
                        autoComplete="off"
                        value={airtelClientId}
                        onChange={(e) => setAirtelClientId(e.target.value)}
                        placeholder="Airtel Client ID"
                        className="w-full px-3 py-2 text-sm font-mono border border-black/15 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">
                        Client Secret{' '}
                        {gatewayMasked?.airtel.clientSecretMasked && (
                          <span className="font-mono text-[#0D7A5F]">
                            [{gatewayMasked.airtel.clientSecretMasked}]
                          </span>
                        )}
                      </label>
                      <input
                        type="password"
                        autoComplete="off"
                        value={airtelClientSecret}
                        onChange={(e) => setAirtelClientSecret(e.target.value)}
                        placeholder="Airtel Client Secret"
                        className="w-full px-3 py-2 text-sm font-mono border border-black/15 rounded-lg"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">
                      Callback Secret{' '}
                      {gatewayMasked?.airtel.callbackSecretMasked && (
                        <span className="font-mono text-[#0D7A5F]">
                          [{gatewayMasked.airtel.callbackSecretMasked}]
                        </span>
                      )}
                    </label>
                    <input
                      type="password"
                      autoComplete="off"
                      value={airtelCallbackSecret}
                      onChange={(e) => setAirtelCallbackSecret(e.target.value)}
                      placeholder="Optional callback signature secret"
                      className="w-full px-3 py-2 text-sm font-mono border border-black/15 rounded-lg"
                    />
                  </div>
                </div>
              )}

              {activeGatewayTab === 'email' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between bg-[#F9F9FB] border border-black/[0.06] rounded-xl p-3.5 text-[15px]">
                    <div>
                      <p className="font-semibold text-[#0D0D0F]">Transactional Email Provider</p>
                      <p className="text-sm text-[#5D5D66]">
                        Configured: {gatewayMasked?.email.configured ? 'Yes' : 'Pending keys'}
                      </p>
                    </div>
                    <label className="flex items-center gap-2 font-medium text-[#0D0D0F]">
                      <input
                        type="checkbox"
                        checked={emailEnabled}
                        onChange={(e) => setEmailEnabled(e.target.checked)}
                      />
                      <span>Enable Outbound Email</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[15px] font-medium mb-1">Provider</label>
                      <select
                        value={emailProvider}
                        onChange={(e) => setEmailProvider(e.target.value as 'resend' | 'smtp')}
                        className="w-full px-3 py-2 text-[15px] border border-black/15 rounded-lg bg-white"
                      >
                        <option value="resend">Resend API</option>
                        <option value="smtp">Custom SMTP</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[15px] font-medium mb-1">From Email</label>
                      <input
                        type="email"
                        value={emailFrom}
                        onChange={(e) => setEmailFrom(e.target.value)}
                        className="w-full px-3 py-2 text-[15px] font-mono border border-black/15 rounded-lg"
                      />
                    </div>
                  </div>

                  {emailProvider === 'resend' ? (
                    <div>
                      <label className="block text-[15px] font-medium mb-1">
                        Resend API Key{' '}
                        {gatewayMasked?.email.apiKeyMasked && (
                          <span className="font-mono text-[#0D7A5F]">
                            [{gatewayMasked.email.apiKeyMasked}]
                          </span>
                        )}
                      </label>
                      <input
                        type="password"
                        autoComplete="off"
                        value={emailApiKey}
                        onChange={(e) => setEmailApiKey(e.target.value)}
                        placeholder="re_..."
                        className="w-full px-3 py-2 text-[15px] font-mono border border-black/15 rounded-lg"
                      />
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={smtpHost}
                        onChange={(e) => setSmtpHost(e.target.value)}
                        placeholder="SMTP Host (e.g. smtp.mailgun.org)"
                        className="px-3 py-2 text-[15px] font-mono border border-black/15 rounded-lg"
                      />
                      <input
                        type="number"
                        value={smtpPort}
                        onChange={(e) => setSmtpPort(Number(e.target.value))}
                        placeholder="587"
                        className="px-3 py-2 text-[15px] font-mono border border-black/15 rounded-lg"
                      />
                      <input
                        type="text"
                        value={smtpUser}
                        onChange={(e) => setSmtpUser(e.target.value)}
                        placeholder="SMTP Username"
                        className="px-3 py-2 text-[15px] font-mono border border-black/15 rounded-lg"
                      />
                      <input
                        type="password"
                        autoComplete="off"
                        value={smtpPass}
                        onChange={(e) => setSmtpPass(e.target.value)}
                        placeholder="SMTP Password"
                        className="px-3 py-2 text-[15px] font-mono border border-black/15 rounded-lg"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-[15px] font-medium mb-1">
                      Send Live Test Email To (optional)
                    </label>
                    <input
                      type="email"
                      value={testEmailRecipient}
                      onChange={(e) => setTestEmailRecipient(e.target.value)}
                      placeholder="e.g. admin@aieducation.rw"
                      className="w-full px-3 py-2 text-[15px] border border-black/15 rounded-lg"
                    />
                  </div>
                </div>
              )}

              {activeGatewayTab === 'sms' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between bg-[#F9F9FB] border border-black/[0.06] rounded-xl p-3.5 text-[15px]">
                    <div>
                      <p className="font-semibold text-[#0D0D0F]">SMS Notification Gateway</p>
                      <p className="text-sm text-[#5D5D66]">
                        Configured: {gatewayMasked?.sms.configured ? 'Yes' : 'Pending keys'}
                      </p>
                    </div>
                    <label className="flex items-center gap-2 font-medium text-[#0D0D0F]">
                      <input
                        type="checkbox"
                        checked={smsEnabled}
                        onChange={(e) => setSmsEnabled(e.target.checked)}
                      />
                      <span>Enable SMS</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <select
                      value={smsProvider}
                      onChange={(e) =>
                        setSmsProvider(e.target.value as 'africastalking' | 'twilio' | 'custom')
                      }
                      className="px-3 py-2 text-[15px] border border-black/15 rounded-lg bg-white"
                    >
                      <option value="africastalking">Africa's Talking</option>
                      <option value="twilio">Twilio</option>
                      <option value="custom">Custom HTTP</option>
                    </select>
                    <input
                      type="text"
                      value={smsSenderId}
                      onChange={(e) => setSmsSenderId(e.target.value)}
                      placeholder="Sender ID (AIEDU_RW)"
                      className="px-3 py-2 text-[15px] font-mono border border-black/15 rounded-lg"
                    />
                    <input
                      type="text"
                      value={smsUsername}
                      onChange={(e) => setSmsUsername(e.target.value)}
                      placeholder="API Username"
                      className="px-3 py-2 text-[15px] font-mono border border-black/15 rounded-lg"
                    />
                  </div>
                  <input
                    type="password"
                    autoComplete="off"
                    value={smsApiKey}
                    onChange={(e) => setSmsApiKey(e.target.value)}
                    placeholder={
                      gatewayMasked?.sms.apiKeyMasked
                        ? `Saved [${gatewayMasked.sms.apiKeyMasked}] — enter new key to update`
                        : 'Enter SMS API Key'
                    }
                    className="w-full px-3 py-2 text-[15px] font-mono border border-black/15 rounded-lg"
                  />
                  <div>
                    <label className="block text-[15px] font-medium mb-1">
                      Send Live Test SMS To Phone (optional)
                    </label>
                    <input
                      type="tel"
                      value={testSmsRecipient}
                      onChange={(e) => setTestSmsRecipient(e.target.value)}
                      placeholder="e.g. +250788000000"
                      className="w-full px-3 py-2 text-[15px] font-mono border border-black/15 rounded-lg"
                    />
                  </div>
                </div>
              )}

              {activeGatewayTab === 'cloud_storage' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between bg-[#F9F9FB] border border-black/[0.06] rounded-xl p-3.5 text-[15px]">
                    <div>
                      <p className="font-semibold text-[#0D0D0F]">
                        HD Course Video &amp; Cloud Media Storage
                      </p>
                      <p className="text-sm text-[#5D5D66] font-mono">
                        Source: {gatewayMasked?.cloudStorage?.source || 'default'} · Active Provider:{' '}
                        {storageProvider}
                      </p>
                    </div>
                    <label className="flex items-center gap-2 font-medium text-[#0D0D0F]">
                      <input
                        type="checkbox"
                        checked={storageEnabled}
                        onChange={(e) => setStorageEnabled(e.target.checked)}
                      />
                      <span>Enable Cloud Storage</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[15px] font-medium mb-1">
                        Primary Storage &amp; Streaming Driver
                      </label>
                      <select
                        value={storageProvider}
                        onChange={(e) =>
                          setStorageProvider(e.target.value as CloudStorageProvider)
                        }
                        className="w-full px-3 py-2 text-[15px] border border-black/15 rounded-lg bg-white"
                      >
                        <option value="server_stream">
                          Built-in Chunked Server Stream (HTTP 206 Byte-Range, up to 2 GB)
                        </option>
                        <option value="firebase_storage">
                          Firebase Cloud Storage (Resumable Bucket + Auto-Fallback)
                        </option>
                        <option value="s3_compatible">
                          S3-Compatible Object Storage (Cloudflare R2 / AWS S3 / Backblaze B2)
                        </option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[15px] font-medium mb-1">
                        Signed Stream URL TTL (seconds)
                      </label>
                      <input
                        type="number"
                        min={60}
                        max={86400}
                        value={signedUrlTtlSeconds}
                        onChange={(e) => setSignedUrlTtlSeconds(Number(e.target.value))}
                        className="w-full px-3 py-2 text-[15px] font-mono border border-black/15 rounded-lg"
                      />
                    </div>
                  </div>

                  {storageProvider === 'firebase_storage' && (
                    <div className="bg-[#F2FBF8] border border-[#0D7A5F]/20 rounded-xl p-4 text-[15px] text-[#3F3F46] space-y-1">
                      <p className="font-semibold text-[#0D0D0F]">
                        Firebase Cloud Storage Integration
                      </p>
                      <p className="text-sm">
                        Direct resumable uploads go to <span className="font-mono">/lectures/&lt;courseId&gt;/protected|public/</span> under your configured bucket, enforcing enrollment and staff security rules. If the Firebase Storage bucket is not provisioned on your plan yet, uploads fall back automatically to the built-in 2 GB chunked range streaming engine.
                      </p>
                    </div>
                  )}

                  {storageProvider === 's3_compatible' && (
                    <div className="space-y-3 pt-1">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-sm font-medium mb-1">
                            S3 HTTPS Endpoint URL
                          </label>
                          <input
                            type="url"
                            value={s3Endpoint}
                            onChange={(e) => setS3Endpoint(e.target.value)}
                            placeholder="https://<account>.r2.cloudflarestorage.com"
                            className="w-full px-3 py-2 text-sm font-mono border border-black/15 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium mb-1">Bucket Name</label>
                          <input
                            type="text"
                            value={s3Bucket}
                            onChange={(e) => setS3Bucket(e.target.value)}
                            placeholder="ai-education-rw-videos"
                            className="w-full px-3 py-2 text-sm font-mono border border-black/15 rounded-lg"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-sm font-medium mb-1">Region</label>
                          <input
                            type="text"
                            value={s3Region}
                            onChange={(e) => setS3Region(e.target.value)}
                            placeholder="auto or us-east-1"
                            className="w-full px-3 py-2 text-sm font-mono border border-black/15 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium mb-1">
                            Public CDN Base URL (optional)
                          </label>
                          <input
                            type="url"
                            value={s3PublicBaseUrl}
                            onChange={(e) => setS3PublicBaseUrl(e.target.value)}
                            placeholder="https://cdn.aieducation.rw"
                            className="w-full px-3 py-2 text-sm font-mono border border-black/15 rounded-lg"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-sm font-medium mb-1">
                            Access Key ID{' '}
                            {gatewayMasked?.cloudStorage?.s3AccessKeyIdMasked && (
                              <span className="font-mono text-[#0D7A5F]">
                                [{gatewayMasked.cloudStorage.s3AccessKeyIdMasked}]
                              </span>
                            )}
                          </label>
                          <input
                            type="password"
                            autoComplete="off"
                            value={s3AccessKeyId}
                            onChange={(e) => setS3AccessKeyId(e.target.value)}
                            placeholder={
                              gatewayMasked?.cloudStorage?.s3AccessKeyIdMasked
                                ? 'Leave blank to keep saved key'
                                : 'Enter S3 Access Key ID'
                            }
                            className="w-full px-3 py-2 text-sm font-mono border border-black/15 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium mb-1">
                            Secret Access Key{' '}
                            {gatewayMasked?.cloudStorage?.s3SecretAccessKeyMasked && (
                              <span className="font-mono text-[#0D7A5F]">
                                [{gatewayMasked.cloudStorage.s3SecretAccessKeyMasked}]
                              </span>
                            )}
                          </label>
                          <input
                            type="password"
                            autoComplete="off"
                            value={s3SecretAccessKey}
                            onChange={(e) => setS3SecretAccessKey(e.target.value)}
                            placeholder={
                              gatewayMasked?.cloudStorage?.s3SecretAccessKeyMasked
                                ? 'Leave blank to keep saved secret'
                                : 'Enter S3 Secret Access Key'
                            }
                            className="w-full px-3 py-2 text-sm font-mono border border-black/15 rounded-lg"
                          />
                        </div>
                      </div>

                      <label className="inline-flex items-center gap-2 text-sm text-[#0D0D0F]">
                        <input
                          type="checkbox"
                          checked={s3ForcePathStyle}
                          onChange={(e) => setS3ForcePathStyle(e.target.checked)}
                        />
                        <span>Use path-style S3 URLs (recommended for R2, MinIO &amp; B2)</span>
                      </label>
                    </div>
                  )}
                </div>
              )}

              {gatewaySaveMsg && (
                <p className="text-[15px] font-medium text-[#0D7A5F]">{gatewaySaveMsg}</p>
              )}
              {gatewayTestMsg && (
                <p
                  className={`text-[15px] font-medium ${
                    gatewayTestMsg.ok ? 'text-[#0D7A5F]' : 'text-[#DC2626]'
                  }`}
                >
                  {gatewayTestMsg.text}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={gatewayBusy}
                  className="px-4 py-2 text-[15px] font-medium text-white bg-[#0D0D0F] rounded-lg hover:bg-[#232329]"
                >
                  {gatewayBusy ? 'Saving...' : 'Save Encrypted Gateway Keys'}
                </button>
                <button
                  type="button"
                  disabled={gatewayBusy}
                  onClick={() => handleTestGateway(activeGatewayTab)}
                  className="px-4 py-2 text-[15px] font-medium border border-black/15 rounded-lg hover:border-black/35"
                >
                  Test {activeGatewayTab === 'cloud_storage' ? 'CLOUD STORAGE' : activeGatewayTab.toUpperCase()} Connection
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* AUTOMATED XML SITEMAP & ROBOTS.TXT GENERATOR */}
        <div className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold tracking-wide text-[#0D7A5F] uppercase flex items-center gap-1.5">
                <Globe className="w-4 h-4" />
                <span>Search Engine Indexing &amp; Bilingual Crawler Policy</span>
              </p>
              <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#0D0D0F] mt-0.5">
                Automated XML Sitemap &amp; robots.txt Generator
              </h2>
              <p className="text-[15px] text-[#5D5D66] mt-1 max-w-3xl">
                Automatically indexes all public courses, learning paths, programmes, and bilingual English/Kinyarwanda landing pages at{' '}
                <code className="font-mono text-[#0D0D0F]">/sitemap.xml</code> and{' '}
                <code className="font-mono text-[#0D0D0F]">/robots.txt</code>.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href="/sitemap.xml"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[15px] font-medium border border-black/15 rounded-lg hover:border-black/35 text-[#0D0D0F]"
              >
                <span>Open /sitemap.xml</span>
                <ExternalLink className="w-4 h-4 text-[#5D5D66]" />
              </a>
              <a
                href="/robots.txt"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[15px] font-medium border border-black/15 rounded-lg hover:border-black/35 text-[#0D0D0F]"
              >
                <span>Open /robots.txt</span>
                <ExternalLink className="w-4 h-4 text-[#5D5D66]" />
              </a>
            </div>
          </div>

          {/* Summary Index Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="bg-[#F9F9FB] border border-black/[0.06] rounded-xl p-3.5">
              <p className="text-sm text-[#5D5D66]">Total Indexed URLs</p>
              <p className="text-xl font-display font-bold tabular-nums text-[#0D0D0F] mt-0.5">
                {sitemapEntries.length}
              </p>
            </div>
            <div className="bg-[#F9F9FB] border border-black/[0.06] rounded-xl p-3.5">
              <p className="text-sm text-[#5D5D66]">Public Landing</p>
              <p className="text-xl font-display font-bold tabular-nums text-[#0D0D0F] mt-0.5">
                {sitemapEntries.filter((e) => e.category === 'landing').length}
              </p>
            </div>
            <div className="bg-[#F9F9FB] border border-black/[0.06] rounded-xl p-3.5">
              <p className="text-sm text-[#5D5D66]">Courses</p>
              <p className="text-xl font-display font-bold tabular-nums text-[#0D7A5F] mt-0.5">
                {sitemapEntries.filter((e) => e.category === 'course').length}
              </p>
            </div>
            <div className="bg-[#F9F9FB] border border-black/[0.06] rounded-xl p-3.5">
              <p className="text-sm text-[#5D5D66]">Guides &amp; Topics</p>
              <p className="text-xl font-display font-bold tabular-nums text-[#0D0D0F] mt-0.5">
                {sitemapEntries.filter((e) => e.category === 'guide' || e.category === 'topic').length}
              </p>
            </div>
            <div className="bg-[#F9F9FB] border border-black/[0.06] rounded-xl p-3.5">
              <p className="text-sm text-[#5D5D66]">Events &amp; Cohorts</p>
              <p className="text-xl font-display font-bold tabular-nums text-[#0D0D0F] mt-0.5">
                {sitemapEntries.filter((e) => e.category === 'programme').length}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Crawler Settings Controls */}
            <div className="lg:col-span-5 space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-[15px] font-medium text-[#0D0D0F]">
                    Canonical Base Domain URL
                  </label>
                  <button
                    type="button"
                    onClick={() => setSiteBaseUrl(runtimeOrigin)}
                    className="inline-flex items-center gap-1 text-sm font-medium text-[#0D7A5F] hover:underline"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Use Current Host</span>
                  </button>
                </div>
                <input
                  type="url"
                  disabled={!access.isSuperadmin}
                  value={siteBaseUrl}
                  onChange={(e) => setSiteBaseUrl(e.target.value)}
                  placeholder="https://ai.education.rw"
                  className="w-full px-3.5 py-2 text-[15px] font-mono border border-black/15 rounded-lg"
                />
              </div>

              <div className="bg-[#F9F9FB] border border-black/[0.08] rounded-xl p-4 space-y-2.5">
                <p className="text-sm font-semibold uppercase tracking-wide text-[#5D5D66]">
                  XML Sitemap Inclusion Rules
                </p>
                <label className="flex items-center gap-2.5 text-[15px] text-[#0D0D0F] cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!access.isSuperadmin}
                    checked={sitemapEnabled}
                    onChange={(e) => setSitemapEnabled(e.target.checked)}
                  />
                  <span className="font-medium">Serve automated /sitemap.xml endpoint</span>
                </label>
                <label className="flex items-center gap-2.5 text-[15px] text-[#0D0D0F] cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!access.isSuperadmin || !sitemapEnabled}
                    checked={sitemapIncludeCourses}
                    onChange={(e) => setSitemapIncludeCourses(e.target.checked)}
                  />
                  <span>Include all public courses (/courses/&lt;slug&gt;)</span>
                </label>
                <label className="flex items-center gap-2.5 text-[15px] text-[#0D0D0F] cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!access.isSuperadmin || !sitemapEnabled}
                    checked={sitemapIncludePaths}
                    onChange={(e) => setSitemapIncludePaths(e.target.checked)}
                  />
                  <span>Include guided learning paths &amp; sector tracks</span>
                </label>
                <label className="flex items-center gap-2.5 text-[15px] text-[#0D0D0F] cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!access.isSuperadmin || !sitemapEnabled}
                    checked={sitemapIncludeProgrammes}
                    onChange={(e) => setSitemapIncludeProgrammes(e.target.checked)}
                  />
                  <span>Include workshops, bootcamps &amp; programmes</span>
                </label>
                <label className="flex items-center gap-2.5 text-[15px] text-[#0D0D0F] cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!access.isSuperadmin || !sitemapEnabled}
                    checked={sitemapIncludeBilingual}
                    onChange={(e) => setSitemapIncludeBilingual(e.target.checked)}
                  />
                  <span>Generate bilingual EN &amp; RW hreflang alternates</span>
                </label>
                <label className="flex items-center gap-2.5 text-[15px] text-[#0D0D0F] cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!access.isSuperadmin || !sitemapEnabled}
                    checked={sitemapIncludeGuides}
                    onChange={(e) => setSitemapIncludeGuides(e.target.checked)}
                  />
                  <span>Include published SEO guides &amp; sector topic hubs</span>
                </label>
              </div>

              <div className="bg-[#F9F9FB] border border-black/[0.08] rounded-xl p-4 space-y-3">
                <label className="flex items-center gap-2.5 text-[15px] text-[#0D0D0F] cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!access.isSuperadmin}
                    checked={robotsAllowIndexing}
                    onChange={(e) => setRobotsAllowIndexing(e.target.checked)}
                  />
                  <span className="font-medium">Allow Google &amp; search engines to index site</span>
                </label>
                {!robotsAllowIndexing && (
                  <p className="text-sm text-[#DC2626] font-medium">
                    Search engine indexing is currently blocked (`Disallow: /`).
                  </p>
                )}

                <div>
                  <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                    Disallow Paths (one path per line)
                  </label>
                  <textarea
                    rows={3}
                    maxLength={1000}
                    disabled={!access.isSuperadmin || !robotsAllowIndexing}
                    value={robotsDisallowPaths}
                    onChange={(e) => setRobotsDisallowPaths(e.target.value)}
                    placeholder={'/admin\n/dashboard\n/api/'}
                    className="w-full px-3 py-2 text-[15px] font-mono bg-white border border-black/15 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                    Custom robots.txt Rules (optional)
                  </label>
                  <textarea
                    rows={2}
                    maxLength={1500}
                    disabled={!access.isSuperadmin}
                    value={robotsCustomRules}
                    onChange={(e) => setRobotsCustomRules(e.target.value)}
                    placeholder={'User-agent: Googlebot\nAllow: /courses/'}
                    className="w-full px-3 py-2 text-[15px] font-mono bg-white border border-black/15 rounded-lg"
                  />
                </div>
              </div>

              <div className="bg-[#F9F9FB] border border-black/[0.08] rounded-xl p-4 space-y-3">
                <p className="text-sm font-semibold uppercase tracking-wide text-[#5D5D66]">
                  Google Search Console &amp; Privacy-First Analytics
                </p>
                <div>
                  <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                    Google Search Console Verification Token (optional)
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    disabled={!access.isSuperadmin}
                    value={googleSiteVerification}
                    onChange={(e) => setGoogleSiteVerification(e.target.value)}
                    placeholder="Paste verification meta content token"
                    className="w-full px-3 py-2 text-[15px] font-mono bg-white border border-black/15 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                    GA4 Measurement ID (optional, PII-free &amp; Law No. 058/2021 opt-out safe)
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    disabled={!access.isSuperadmin}
                    value={gaMeasurementId}
                    onChange={(e) => setGaMeasurementId(e.target.value)}
                    placeholder="G-XXXXXXXXXX"
                    className="w-full px-3 py-2 text-[15px] font-mono bg-white border border-black/15 rounded-lg"
                  />
                </div>
              </div>

              {crawlerFeedback && (
                <p className="text-[15px] font-medium text-[#0D7A5F]">{crawlerFeedback}</p>
              )}

              {access.isSuperadmin && (
                <button
                  type="button"
                  disabled={settingsBusy}
                  onClick={() =>
                    savePlatformSettingsToFirestore('Updated automated XML sitemap & robots.txt configuration')
                  }
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-[15px] font-semibold text-white bg-[#0D7A5F] hover:bg-[#095945] rounded-lg disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>{settingsBusy ? 'Saving...' : 'Save Sitemap & Crawler Rules'}</span>
                </button>
              )}
            </div>

            {/* Live Generator Preview & Export */}
            <div className="lg:col-span-7 flex flex-col border border-black/[0.08] rounded-2xl overflow-hidden bg-[#FAFAFA]">
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-white border-b border-black/[0.08]">
                <div className="inline-flex bg-[#F4F5F7] p-1 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setCrawlerPreviewTab('sitemap')}
                    className={`px-3.5 py-1.5 text-[15px] font-medium rounded-md transition-colors ${
                      crawlerPreviewTab === 'sitemap'
                        ? 'bg-white text-[#0D0D0F] shadow-2xs'
                        : 'text-[#5D5D66] hover:text-[#0D0D0F]'
                    }`}
                  >
                    sitemap.xml ({sitemapEntries.length} URLs)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCrawlerPreviewTab('robots')}
                    className={`px-3.5 py-1.5 text-[15px] font-medium rounded-md transition-colors ${
                      crawlerPreviewTab === 'robots'
                        ? 'bg-white text-[#0D0D0F] shadow-2xs'
                        : 'text-[#5D5D66] hover:text-[#0D0D0F]'
                    }`}
                  >
                    robots.txt
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const content =
                        crawlerPreviewTab === 'sitemap' ? generatedXmlSitemap : generatedRobotsTxt;
                      try {
                        await navigator.clipboard.writeText(content);
                        setCrawlerFeedback(
                          `Copied ${crawlerPreviewTab === 'sitemap' ? 'sitemap.xml' : 'robots.txt'} to clipboard.`
                        );
                      } catch {
                        setCrawlerFeedback('Could not copy to clipboard.');
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[15px] font-medium border border-black/15 rounded-lg bg-white hover:border-black/35"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const content =
                        crawlerPreviewTab === 'sitemap' ? generatedXmlSitemap : generatedRobotsTxt;
                      const filename =
                        crawlerPreviewTab === 'sitemap' ? 'sitemap.xml' : 'robots.txt';
                      const mime =
                        crawlerPreviewTab === 'sitemap' ? 'application/xml' : 'text/plain';
                      const blob = new Blob([content], { type: `${mime};charset=utf-8` });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = filename;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      URL.revokeObjectURL(url);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[15px] font-medium bg-[#0D0D0F] text-white rounded-lg hover:bg-[#232329]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download {crawlerPreviewTab === 'sitemap' ? 'XML' : 'TXT'}</span>
                  </button>
                </div>
              </div>

              <pre className="p-4 text-[13px] font-mono leading-relaxed text-[#0D0D0F] overflow-auto max-h-[520px] admin-scroll whitespace-pre-wrap break-all">
                {crawlerPreviewTab === 'sitemap' ? generatedXmlSitemap : generatedRobotsTxt}
              </pre>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // SECURITY & BACKUP EXPORT
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
      <div className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4">
        <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#0D0D0F]">
          Operational CSV Reports
        </h2>
        <p className="text-[15px] text-[#5D5D66] leading-relaxed">
          Download structured operational spreadsheets from live Firestore records for reconciliation and reporting.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                `learners-${Date.now()}.csv`,
                ['UID', 'Name', 'Email', 'Role', 'Status', 'Language'],
                users.map((u) => [
                  u.uid,
                  u.displayName,
                  u.email,
                  u.role,
                  u.accountStatus,
                  u.preferredLanguage
                ])
              )
            }
            className="px-4 py-2.5 text-[15px] font-medium border border-black/15 rounded-lg hover:border-black/35 text-left"
          >
            Download Learners CSV ({users.length})
          </button>

          <button
            type="button"
            onClick={() =>
              downloadCsv(
                `enrollments-${Date.now()}.csv`,
                ['ID', 'User', 'Email', 'Course', 'Status', 'Access Type', 'Amount RWF', 'Completed Days'],
                enrollments.map((e) => [
                  e.id,
                  e.userName,
                  e.userEmail,
                  e.courseId,
                  e.status,
                  e.accessType ?? 'paid',
                  e.amountRwf,
                  e.completedDays.length
                ])
              )
            }
            className="px-4 py-2.5 text-sm font-medium border border-black/15 rounded-lg hover:border-black/35 text-left"
          >
            Download Enrollments CSV ({enrollments.length})
          </button>

          <button
            type="button"
            onClick={() =>
              downloadCsv(
                `payments-${Date.now()}.csv`,
                ['Payment ID', 'Reference', 'Provider', 'Phone Masked', 'Course', 'Amount RWF', 'Status', 'Verified By'],
                payments.map((p) => [
                  p.id,
                  p.transactionRef,
                  p.provider,
                  p.phoneMasked,
                  p.courseId,
                  p.amountRwf,
                  p.status,
                  p.verifiedBy ?? ''
                ])
              )
            }
            className="px-4 py-2.5 text-sm font-medium border border-black/15 rounded-lg hover:border-black/35 text-left"
          >
            Download Payments CSV ({payments.length})
          </button>

          <button
            type="button"
            onClick={() =>
              downloadCsv(
                `audit-logs-${Date.now()}.csv`,
                ['ID', 'Actor', 'Action', 'Collection', 'Target ID', 'Reason', 'Summary'],
                auditLogs.map((l) => [
                  l.id,
                  l.actorEmail,
                  l.action,
                  l.targetCollection,
                  l.targetId,
                  l.reason ?? '',
                  l.summary
                ])
              )
            }
            className="px-4 py-2.5 text-sm font-medium border border-black/15 rounded-lg hover:border-black/35 text-left"
          >
            Download Audit Logs CSV ({auditLogs.length})
          </button>
        </div>
      </div>

      <div className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4">
        <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#0D0D0F]">
          Business Data Backup Snapshot
        </h2>
        <p className="text-[15px] text-[#5D5D66] leading-relaxed">
          Export a complete portable JSON backup of courses, learners, enrollments, payments, refunds, certificates, support requests, and audit history.
        </p>
        <button
          type="button"
          onClick={() =>
            downloadJson(`ai-education-rwanda-backup-${new Date().toISOString().slice(0, 10)}.json`, {
              exportedAt: new Date().toISOString(),
              exportedBy: user.email,
              courses,
              users,
              staffRoles,
              enrollments,
              payments,
              refunds: data.refunds,
              referralProfiles: data.referralProfiles,
              referrals: data.referrals,
              referralPayouts: data.referralPayouts,
              certificates: data.certificates,
              submissions: data.submissions,
              supportTickets: data.supportTickets,
              auditLogs
            })
          }
          className="px-5 py-2.5 text-[15px] font-medium text-white bg-[#0D0D0F] rounded-lg"
        >
          Export Portable JSON Backup
        </button>
      </div>
    </div>
  );
}
