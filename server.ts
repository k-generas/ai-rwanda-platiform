import express, { type NextFunction, type Request, type RequestHandler, type Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import https from 'https';
import net from 'net';
import nodemailer from 'nodemailer';
import os from 'os';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import type {
  CloudStorageProvider,
  Course,
  Language,
  LearningPath,
  PageRoute,
  PlatformSettings,
  ProgrammeRecord,
  SeoArticle,
  SeoPageConfig,
  SeoRedirect,
  VideoAccessLevel
} from './src/types.ts';
import { COURSES } from './src/data/curriculum.ts';
import {
  DEFAULT_OG_IMAGE_PATH,
  buildRobotsTxt,
  buildSitemapIndexXml,
  buildSsrFallbackHtml,
  buildXmlSitemap,
  escapeHtmlAttr,
  localizeRoutePath,
  parseAppPathname,
  resolveSeoForRoute
} from './src/lib/seo.ts';
import {
  getTopicBySlugOrId,
  mergePublishedArticles
} from './src/lib/seoContent.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveServerPort(): number {
  const portIdx = process.argv.indexOf('--port');
  if (portIdx !== -1 && process.argv[portIdx + 1]) {
    const cliPort = Number(process.argv[portIdx + 1]);
    if (Number.isInteger(cliPort) && cliPort > 0 && cliPort <= 65535) {
      return cliPort;
    }
  }
  const portEq = process.argv.find((arg) => arg.startsWith('--port='));
  if (portEq) {
    const cliPort = Number(portEq.slice('--port='.length));
    if (Number.isInteger(cliPort) && cliPort > 0 && cliPort <= 65535) {
      return cliPort;
    }
  }
  const envPort = Number(process.env.PORT);
  if (Number.isInteger(envPort) && envPort > 0 && envPort <= 65535) {
    return envPort;
  }
  return 3000;
}

function resolveServerHost(): string {
  const hostIdx = process.argv.indexOf('--host');
  if (hostIdx !== -1 && process.argv[hostIdx + 1]) {
    return process.argv[hostIdx + 1];
  }
  const hostEq = process.argv.find((arg) => arg.startsWith('--host='));
  if (hostEq) {
    return hostEq.slice('--host='.length) || '0.0.0.0';
  }
  return '0.0.0.0';
}

const PORT = resolveServerPort();
const HOST = resolveServerHost();
const SUPERADMIN_EMAILS = new Set([
  'generaskagiraneza@gmail.com',
  'generaskagiraneza9@gmail.com'
]);

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig {
  try {
    const raw = fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf8');
    const parsed = JSON.parse(raw) as FirebaseAppletConfig;
    return parsed;
  } catch {
    return { projectId: process.env.FIREBASE_PROJECT_ID || 'gen-lang-client-0148235673' };
  }
}

const FIREBASE_CONFIG = loadFirebaseConfig();
const FIREBASE_PROJECT_ID = FIREBASE_CONFIG.projectId;
const FIRESTORE_DB_ID = FIREBASE_CONFIG.firestoreDatabaseId || '(default)';

type FirestoreRestValue = {
  stringValue?: string;
  booleanValue?: boolean;
  integerValue?: string;
  doubleValue?: number;
  timestampValue?: string;
  nullValue?: null;
  arrayValue?: { values?: FirestoreRestValue[] };
  mapValue?: { fields?: Record<string, FirestoreRestValue> };
};

function decodeFirestoreRestValue(val?: FirestoreRestValue): unknown {
  if (!val) return undefined;
  if (val.stringValue !== undefined) return val.stringValue;
  if (val.booleanValue !== undefined) return val.booleanValue;
  if (val.integerValue !== undefined) return Number(val.integerValue);
  if (val.doubleValue !== undefined) return Number(val.doubleValue);
  if (val.timestampValue !== undefined) return val.timestampValue;
  if (val.nullValue !== undefined) return null;
  if (val.arrayValue) {
    return (val.arrayValue.values || []).map((v) => decodeFirestoreRestValue(v));
  }
  if (val.mapValue) {
    const out: Record<string, unknown> = {};
    const fields = val.mapValue.fields || {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreRestValue(v);
    }
    return out;
  }
  return undefined;
}

function decodeFirestoreDoc(docJson: { fields?: Record<string, FirestoreRestValue> }): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const fields = docJson.fields || {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeFirestoreRestValue(v);
  }
  return out;
}

async function fetchPublicFirestoreDoc(
  collectionPath: string,
  docId: string
): Promise<Record<string, unknown> | null> {
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    FIREBASE_PROJECT_ID
  )}/databases/${encodeURIComponent(
    FIRESTORE_DB_ID
  )}/documents/${encodeURIComponent(collectionPath)}/${encodeURIComponent(docId)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const json = (await res.json()) as { fields?: Record<string, FirestoreRestValue> };
    return decodeFirestoreDoc(json);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchPublicFirestoreList(
  collectionPath: string,
  pageSize = 200
): Promise<Record<string, unknown>[]> {
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    FIREBASE_PROJECT_ID
  )}/databases/${encodeURIComponent(
    FIRESTORE_DB_ID
  )}/documents/${encodeURIComponent(collectionPath)}?pageSize=${pageSize}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return [];
    const json = (await res.json()) as {
      documents?: Array<{ fields?: Record<string, FirestoreRestValue> }>;
    };
    return (json.documents || []).map((d) => decodeFirestoreDoc(d));
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function runPublicFirestoreStructuredQuery(
  collectionId: string,
  fieldPath: string,
  op: 'EQUAL' | 'IN',
  value: FirestoreRestValue,
  limit = 200
): Promise<Record<string, unknown>[]> {
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    FIREBASE_PROJECT_ID
  )}/databases/${encodeURIComponent(FIRESTORE_DB_ID)}/documents:runQuery`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId }],
          where: {
            fieldFilter: {
              field: { fieldPath },
              op,
              value
            }
          },
          limit
        }
      }),
      signal: controller.signal
    });
    if (!res.ok) return [];
    const rows = (await res.json()) as Array<{
      document?: { fields?: Record<string, FirestoreRestValue> };
    }>;
    return rows
      .filter((r) => r.document && r.document.fields)
      .map((r) => decodeFirestoreDoc(r.document!));
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

function mapRawCourseDoc(raw: Record<string, unknown>): Course {
  const fallback = COURSES.find((c) => c.id === raw.id) ?? COURSES[0];
  return {
    ...fallback,
    id: String(raw.id || fallback.id),
    slug: String(raw.slug || fallback.slug),
    code: String(raw.code || fallback.code),
    status: (raw.status as Course['status']) || fallback.status,
    category: (raw.category as Course['category']) || fallback.category,
    visibility: (raw.visibility as Course['visibility']) || 'public',
    isFree: Boolean(raw.isFree),
    priceRwf: Number(raw.priceRwf ?? fallback.priceRwf),
    durationDays: Number(raw.durationDays ?? fallback.durationDays),
    capacity: raw.capacity !== undefined ? Number(raw.capacity) : 0,
    certificateEligible: raw.certificateEligible !== false,
    levelRange: String(raw.levelRange || fallback.levelRange),
    startDate: raw.startDate ? String(raw.startDate) : undefined,
    endDate: raw.endDate ? String(raw.endDate) : undefined,
    coverImageUrl: raw.coverImageUrl ? String(raw.coverImageUrl) : undefined,
    promoVideoUrl: raw.promoVideoUrl ? String(raw.promoVideoUrl) : undefined,
    promoVideoAssetId: raw.promoVideoAssetId ? String(raw.promoVideoAssetId) : undefined,
    prerequisitesText: raw.prerequisitesText ? String(raw.prerequisitesText) : undefined,
    seoTitle: raw.seoTitle ? String(raw.seoTitle) : undefined,
    seoDescription: raw.seoDescription ? String(raw.seoDescription) : undefined,
    ogTitle: raw.ogTitle ? String(raw.ogTitle) : undefined,
    ogDescription: raw.ogDescription ? String(raw.ogDescription) : undefined,
    ogImageUrl: raw.ogImageUrl ? String(raw.ogImageUrl) : undefined,
    seoKeywords: raw.seoKeywords ? String(raw.seoKeywords) : undefined,
    noIndex: raw.noIndex === true,
    updatedAt: raw.updatedAt,
    title: {
      en: String(raw.titleEn || fallback.title.en),
      rw: String(raw.titleRw || fallback.title.rw)
    },
    subtitle: {
      en: String(raw.subtitleEn || fallback.subtitle.en),
      rw: String(raw.subtitleRw || fallback.subtitle.rw)
    },
    description: {
      en: String(raw.descriptionEn || fallback.description.en),
      rw: String(raw.descriptionRw || fallback.description.rw)
    },
    outcomes: {
      en: Array.isArray(raw.outcomesEn) ? (raw.outcomesEn as string[]) : fallback.outcomes.en,
      rw: Array.isArray(raw.outcomesRw) ? (raw.outcomesRw as string[]) : fallback.outcomes.rw
    },
    audience: {
      en: Array.isArray(raw.audienceEn) ? (raw.audienceEn as string[]) : fallback.audience.en,
      rw: Array.isArray(raw.audienceRw) ? (raw.audienceRw as string[]) : fallback.audience.rw
    },
    deviceNote: {
      en: typeof raw.deviceNoteEn === 'string' && raw.deviceNoteEn.trim() ? raw.deviceNoteEn : fallback.deviceNote.en,
      rw: typeof raw.deviceNoteRw === 'string' && raw.deviceNoteRw.trim() ? raw.deviceNoteRw : fallback.deviceNote.rw
    }
  };
}

interface PublicSeoSnapshot {
  fetchedAt: number;
  settings: Partial<PlatformSettings> | null;
  courses: Course[];
  learningPaths: LearningPath[];
  programmes: ProgrammeRecord[];
  seoPages: SeoPageConfig[];
  articles: SeoArticle[];
  redirects: SeoRedirect[];
}

let cachedSeoSnapshot: PublicSeoSnapshot | null = null;

async function getPublicSeoSnapshot(): Promise<PublicSeoSnapshot> {
  const now = Date.now();
  if (cachedSeoSnapshot && now - cachedSeoSnapshot.fetchedAt < 30_000) {
    return cachedSeoSnapshot;
  }

  const [
    settingsRaw,
    coursesRaw,
    pathsRaw,
    programmesRaw,
    seoPagesRaw,
    articlesRaw,
    redirectsRaw
  ] = await Promise.all([
    fetchPublicFirestoreDoc('platformSettings', 'public'),
    fetchPublicFirestoreList('courses', 100),
    runPublicFirestoreStructuredQuery('learningPaths', 'isPublished', 'EQUAL', { booleanValue: true }, 100),
    runPublicFirestoreStructuredQuery(
      'programmes',
      'status',
      'IN',
      {
        arrayValue: {
          values: [
            { stringValue: 'upcoming' },
            { stringValue: 'registration_open' },
            { stringValue: 'fully_booked' },
            { stringValue: 'in_progress' },
            { stringValue: 'completed' }
          ]
        }
      },
      100
    ),
    fetchPublicFirestoreList('seoPages', 20),
    runPublicFirestoreStructuredQuery('seoArticles', 'status', 'EQUAL', { stringValue: 'published' }, 200),
    runPublicFirestoreStructuredQuery('seoRedirects', 'isActive', 'EQUAL', { booleanValue: true }, 200)
  ]);

  const courses = coursesRaw.length > 0 ? coursesRaw.map(mapRawCourseDoc) : COURSES;
  const learningPaths = pathsRaw.map((p) => p as unknown as LearningPath);
  const programmes = programmesRaw.map((p) => p as unknown as ProgrammeRecord);
  const seoPages = seoPagesRaw.map((p) => p as unknown as SeoPageConfig);
  const firestoreArticles = articlesRaw.map((a) => a as unknown as SeoArticle);
  const articles = mergePublishedArticles(firestoreArticles, true);
  const redirects = redirectsRaw.map((r) => r as unknown as SeoRedirect);

  cachedSeoSnapshot = {
    fetchedAt: now,
    settings: settingsRaw ? (settingsRaw as unknown as Partial<PlatformSettings>) : null,
    courses,
    learningPaths,
    programmes,
    seoPages,
    articles,
    redirects
  };
  return cachedSeoSnapshot;
}

function resolveRequestOrigin(req: Request): string {
  const configured = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (configured) return configured;
  const host = req.get('x-forwarded-host') || req.get('host');
  if (!host) return `http://localhost:${PORT}`;
  const proto = req.get('x-forwarded-proto') || req.protocol || 'https';
  return `${proto.split(',')[0].trim()}://${host.split(',')[0].trim()}`;
}

const DATA_DIR = process.env.AER_DATA_DIR ? path.resolve(process.env.AER_DATA_DIR) : __dirname;
const VAULT_FILE = path.resolve(DATA_DIR, '.gateway-vault.json');
const LEDGER_FILE = path.resolve(DATA_DIR, '.payment-ledger.json');
const UPLOADS_DIR = path.resolve(DATA_DIR, '.uploads');
const UPLOAD_MANIFEST_FILE = path.resolve(UPLOADS_DIR, 'manifest.json');
const UPLOAD_SESSIONS_DIR = path.resolve(UPLOADS_DIR, '.sessions');

interface GatewayVaultData {
  momo: {
    enabled: boolean;
    environment: 'sandbox' | 'production';
    apiUser: string;
    apiKey: string;
    subscriptionKey: string;
    callbackSecret: string;
    merchantMsisdn: string;
    targetCurrency: 'RWF' | 'EUR';
  };
  airtel: {
    enabled: boolean;
    environment: 'sandbox' | 'production';
    clientId: string;
    clientSecret: string;
    callbackSecret: string;
  };
  email: {
    enabled: boolean;
    provider: 'resend' | 'smtp';
    fromEmail: string;
    apiKey: string;
    smtpHost: string;
    smtpPort: number;
    smtpUser: string;
    smtpPass: string;
  };
  sms: {
    enabled: boolean;
    provider: 'africastalking' | 'twilio' | 'custom';
    senderId: string;
    username: string;
    apiKey: string;
  };
  cloudStorage: {
    enabled: boolean;
    provider: CloudStorageProvider;
    s3Endpoint: string;
    s3Region: string;
    s3Bucket: string;
    s3AccessKeyId: string;
    s3SecretAccessKey: string;
    s3PublicBaseUrl: string;
    s3ForcePathStyle: boolean;
    signedUrlTtlSeconds: number;
  };
  updatedAt?: string;
  updatedBy?: string;
}

const DEFAULT_VAULT: GatewayVaultData = {
  momo: {
    enabled: false,
    environment: 'sandbox',
    apiUser: '',
    apiKey: '',
    subscriptionKey: '',
    callbackSecret: '',
    merchantMsisdn: '',
    targetCurrency: 'RWF'
  },
  airtel: {
    enabled: false,
    environment: 'sandbox',
    clientId: '',
    clientSecret: '',
    callbackSecret: ''
  },
  email: {
    enabled: false,
    provider: 'resend',
    fromEmail: 'noreply@aieducation.rw',
    apiKey: '',
    smtpHost: '',
    smtpPort: 587,
    smtpUser: '',
    smtpPass: ''
  },
  sms: {
    enabled: false,
    provider: 'africastalking',
    senderId: 'AIEDU_RW',
    username: '',
    apiKey: ''
  },
  cloudStorage: {
    enabled: true,
    provider: 'server_stream',
    s3Endpoint: '',
    s3Region: 'auto',
    s3Bucket: '',
    s3AccessKeyId: '',
    s3SecretAccessKey: '',
    s3PublicBaseUrl: '',
    s3ForcePathStyle: true,
    signedUrlTtlSeconds: 900
  }
};

function getVaultCipherKey(): Buffer {
  const secretSeed =
    process.env.GATEWAY_VAULT_SECRET ||
    `aer-vault:${FIREBASE_PROJECT_ID}:${os.hostname()}:v1`;
  return crypto.scryptSync(secretSeed, 'aer-rwanda-salt-2026', 32);
}

function readGatewayVault(): GatewayVaultData {
  try {
    if (!fs.existsSync(VAULT_FILE)) {
      return structuredClone(DEFAULT_VAULT);
    }
    const raw = fs.readFileSync(VAULT_FILE, 'utf8');
    const envelope = JSON.parse(raw) as { iv: string; tag: string; data: string };
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      getVaultCipherKey(),
      Buffer.from(envelope.iv, 'base64')
    );
    decipher.setAuthTag(Buffer.from(envelope.tag, 'base64'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(envelope.data, 'base64')),
      decipher.final()
    ]).toString('utf8');
    const parsed = JSON.parse(decrypted) as Partial<GatewayVaultData>;
    return {
      momo: { ...DEFAULT_VAULT.momo, ...(parsed.momo || {}) },
      airtel: { ...DEFAULT_VAULT.airtel, ...(parsed.airtel || {}) },
      email: { ...DEFAULT_VAULT.email, ...(parsed.email || {}) },
      sms: { ...DEFAULT_VAULT.sms, ...(parsed.sms || {}) },
      cloudStorage: { ...DEFAULT_VAULT.cloudStorage, ...(parsed.cloudStorage || {}) },
      updatedAt: parsed.updatedAt,
      updatedBy: parsed.updatedBy
    };
  } catch {
    return structuredClone(DEFAULT_VAULT);
  }
}

function writeGatewayVault(vault: GatewayVaultData): void {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getVaultCipherKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(vault), 'utf8'),
    cipher.final()
  ]);
  const tag = cipher.getAuthTag();
  const payload = JSON.stringify({
    v: 1,
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    data: encrypted.toString('base64')
  });
  const tmpFile = `${VAULT_FILE}.tmp`;
  fs.writeFileSync(tmpFile, payload, { mode: 0o600 });
  fs.renameSync(tmpFile, VAULT_FILE);
}

interface EffectiveGatewayConfig {
  vault: GatewayVaultData;
  momo: GatewayVaultData['momo'] & { configured: boolean; source: 'vault' | 'env' | 'none' };
  airtel: GatewayVaultData['airtel'] & { configured: boolean; source: 'vault' | 'env' | 'none' };
  email: GatewayVaultData['email'] & { configured: boolean; source: 'vault' | 'env' | 'none' };
  sms: GatewayVaultData['sms'] & { configured: boolean; source: 'vault' | 'env' | 'none' };
  cloudStorage: GatewayVaultData['cloudStorage'] & { configured: boolean; source: 'vault' | 'env' | 'none' };
}

function getEffectiveGatewayConfig(): EffectiveGatewayConfig {
  const vault = readGatewayVault();

  const envMomo = Boolean(process.env.MOMO_API_KEY && process.env.MOMO_API_USER);
  const vaultMomo = Boolean(
    vault.momo.apiUser && vault.momo.apiKey && vault.momo.subscriptionKey
  );
  const momo = {
    ...vault.momo,
    apiUser: process.env.MOMO_API_USER || vault.momo.apiUser,
    apiKey: process.env.MOMO_API_KEY || vault.momo.apiKey,
    subscriptionKey: process.env.MOMO_SUBSCRIPTION_KEY || vault.momo.subscriptionKey,
    enabled: envMomo || (vault.momo.enabled && vaultMomo),
    configured: envMomo || vaultMomo,
    source: (envMomo ? 'env' : vaultMomo ? 'vault' : 'none') as 'vault' | 'env' | 'none'
  };

  const envAirtel = Boolean(process.env.AIRTEL_CLIENT_ID && process.env.AIRTEL_CLIENT_SECRET);
  const vaultAirtel = Boolean(vault.airtel.clientId && vault.airtel.clientSecret);
  const airtel = {
    ...vault.airtel,
    clientId: process.env.AIRTEL_CLIENT_ID || vault.airtel.clientId,
    clientSecret: process.env.AIRTEL_CLIENT_SECRET || vault.airtel.clientSecret,
    enabled: envAirtel || (vault.airtel.enabled && vaultAirtel),
    configured: envAirtel || vaultAirtel,
    source: (envAirtel ? 'env' : vaultAirtel ? 'vault' : 'none') as 'vault' | 'env' | 'none'
  };

  const envEmail = Boolean(process.env.RESEND_API_KEY || process.env.SMTP_HOST);
  const vaultEmail = Boolean(
    (vault.email.provider === 'resend' && vault.email.apiKey) ||
      (vault.email.provider === 'smtp' && vault.email.smtpHost && vault.email.smtpUser)
  );
  const email = {
    ...vault.email,
    apiKey: process.env.RESEND_API_KEY || vault.email.apiKey,
    smtpHost: process.env.SMTP_HOST || vault.email.smtpHost,
    enabled: envEmail || (vault.email.enabled && vaultEmail),
    configured: envEmail || vaultEmail,
    source: (envEmail ? 'env' : vaultEmail ? 'vault' : 'none') as 'vault' | 'env' | 'none'
  };

  const envSms = Boolean(process.env.SMS_API_KEY);
  const vaultSms = Boolean(vault.sms.apiKey);
  const sms = {
    ...vault.sms,
    apiKey: process.env.SMS_API_KEY || vault.sms.apiKey,
    enabled: envSms || (vault.sms.enabled && vaultSms),
    configured: envSms || vaultSms,
    source: (envSms ? 'env' : vaultSms ? 'vault' : 'none') as 'vault' | 'env' | 'none'
  };

  const envStorageProvider = process.env.CLOUD_STORAGE_PROVIDER as CloudStorageProvider | undefined;
  const resolvedProvider: CloudStorageProvider =
    envStorageProvider === 's3_compatible' ||
    envStorageProvider === 'firebase_storage' ||
    envStorageProvider === 'server_stream'
      ? envStorageProvider
      : vault.cloudStorage.provider || 'server_stream';
  const s3Endpoint = (process.env.S3_ENDPOINT || vault.cloudStorage.s3Endpoint || '').trim();
  const s3Region = (process.env.S3_REGION || vault.cloudStorage.s3Region || 'auto').trim();
  const s3Bucket = (process.env.S3_BUCKET || vault.cloudStorage.s3Bucket || '').trim();
  const s3AccessKeyId = (process.env.S3_ACCESS_KEY_ID || vault.cloudStorage.s3AccessKeyId || '').trim();
  const s3SecretAccessKey = (
    process.env.S3_SECRET_ACCESS_KEY ||
    vault.cloudStorage.s3SecretAccessKey ||
    ''
  ).trim();
  const s3PublicBaseUrl = (
    process.env.S3_PUBLIC_BASE_URL ||
    vault.cloudStorage.s3PublicBaseUrl ||
    ''
  ).trim();
  const envS3 = Boolean(
    process.env.S3_ENDPOINT &&
      process.env.S3_BUCKET &&
      process.env.S3_ACCESS_KEY_ID &&
      process.env.S3_SECRET_ACCESS_KEY
  );
  const vaultS3 = Boolean(s3Endpoint && s3Bucket && s3AccessKeyId && s3SecretAccessKey);
  const s3Configured = envS3 || vaultS3;
  const cloudConfigured = resolvedProvider === 's3_compatible' ? s3Configured : true;
  const cloudEnabled =
    resolvedProvider === 's3_compatible'
      ? (envS3 || vault.cloudStorage.enabled) && s3Configured
      : true;

  const cloudStorage = {
    ...vault.cloudStorage,
    provider: resolvedProvider,
    s3Endpoint,
    s3Region,
    s3Bucket,
    s3AccessKeyId,
    s3SecretAccessKey,
    s3PublicBaseUrl,
    enabled: cloudEnabled,
    configured: cloudConfigured,
    source: (envS3 || envStorageProvider
      ? 'env'
      : vaultS3 || vault.cloudStorage.provider !== 'server_stream'
        ? 'vault'
        : 'none') as 'vault' | 'env' | 'none'
  };

  return { vault, momo, airtel, email, sms, cloudStorage };
}

function maskSecret(val: string): string {
  const clean = (val || '').trim();
  if (!clean) return '';
  if (clean.length <= 4) return '****';
  return `${'*'.repeat(Math.min(8, clean.length - 4))}${clean.slice(-4)}`;
}

function buildMaskedGatewayResponse(eff: EffectiveGatewayConfig) {
  return {
    momo: {
      enabled: eff.momo.enabled,
      environment: eff.momo.environment,
      apiUserMasked: maskSecret(eff.momo.apiUser),
      apiKeyMasked: maskSecret(eff.momo.apiKey),
      subscriptionKeyMasked: maskSecret(eff.momo.subscriptionKey),
      callbackSecretMasked: maskSecret(eff.momo.callbackSecret),
      merchantMsisdn: eff.momo.merchantMsisdn,
      targetCurrency: eff.momo.targetCurrency,
      configured: eff.momo.configured,
      source: eff.momo.source
    },
    airtel: {
      enabled: eff.airtel.enabled,
      environment: eff.airtel.environment,
      clientIdMasked: maskSecret(eff.airtel.clientId),
      clientSecretMasked: maskSecret(eff.airtel.clientSecret),
      callbackSecretMasked: maskSecret(eff.airtel.callbackSecret),
      configured: eff.airtel.configured,
      source: eff.airtel.source
    },
    email: {
      enabled: eff.email.enabled,
      provider: eff.email.provider,
      fromEmail: eff.email.fromEmail,
      apiKeyMasked: maskSecret(eff.email.apiKey),
      smtpHost: eff.email.smtpHost,
      smtpPort: eff.email.smtpPort,
      smtpUserMasked: maskSecret(eff.email.smtpUser),
      smtpPassMasked: maskSecret(eff.email.smtpPass),
      configured: eff.email.configured,
      source: eff.email.source
    },
    sms: {
      enabled: eff.sms.enabled,
      provider: eff.sms.provider,
      senderId: eff.sms.senderId,
      username: eff.sms.username,
      apiKeyMasked: maskSecret(eff.sms.apiKey),
      configured: eff.sms.configured,
      source: eff.sms.source
    },
    cloudStorage: {
      enabled: eff.cloudStorage.enabled,
      provider: eff.cloudStorage.provider,
      s3Endpoint: eff.cloudStorage.s3Endpoint,
      s3Region: eff.cloudStorage.s3Region,
      s3Bucket: eff.cloudStorage.s3Bucket,
      s3PublicBaseUrl: eff.cloudStorage.s3PublicBaseUrl,
      s3ForcePathStyle: eff.cloudStorage.s3ForcePathStyle,
      signedUrlTtlSeconds: eff.cloudStorage.signedUrlTtlSeconds,
      s3AccessKeyIdMasked: maskSecret(eff.cloudStorage.s3AccessKeyId),
      s3SecretAccessKeyMasked: maskSecret(eff.cloudStorage.s3SecretAccessKey),
      configured: eff.cloudStorage.configured,
      source: eff.cloudStorage.source
    },
    updatedAt: eff.vault.updatedAt,
    updatedBy: eff.vault.updatedBy
  };
}

function getIntegrationStatus() {
  const eff = getEffectiveGatewayConfig();
  return {
    momoActive: eff.momo.enabled,
    airtelActive: eff.airtel.enabled,
    emailActive: eff.email.enabled,
    smsActive: eff.sms.enabled,
    momoEnvironment: eff.momo.environment,
    airtelEnvironment: eff.airtel.environment,
    cloudStorageProvider: eff.cloudStorage.provider,
    cloudStorageActive: eff.cloudStorage.enabled
  };
}

// =========================================================================
// Durable Idempotent Payment Ledger
// =========================================================================

interface PaymentRequestRecord {
  paymentId: string;
  idempotencyKey: string;
  provider: 'mtn_momo' | 'airtel_money';
  phoneMasked: string;
  amountRwf: number;
  originalAmountRwf?: number;
  discountRwf?: number;
  couponCode?: string;
  referralCode?: string;
  courseId: string;
  userId: string;
  transactionRef: string;
  externalReferenceId?: string;
  status: 'pending' | 'verified' | 'failed';
  integrationActive: boolean;
  verificationMode: 'live_gateway' | 'gateway_awaiting_pin' | 'manual_review_required';
  gatewayMessage?: string;
  createdAt: string;
  updatedAt?: string;
}

const MAX_IN_MEMORY_LEDGER = 5000;
const processedIdempotency = new Map<string, PaymentRequestRecord>();
const paymentById = new Map<string, PaymentRequestRecord>();
let ledgerWriteTimer: NodeJS.Timeout | null = null;

function loadPaymentLedger(): void {
  try {
    if (!fs.existsSync(LEDGER_FILE)) return;
    const raw = fs.readFileSync(LEDGER_FILE, 'utf8');
    const records = JSON.parse(raw) as PaymentRequestRecord[];
    if (!Array.isArray(records)) return;
    for (const rec of records.slice(-MAX_IN_MEMORY_LEDGER)) {
      if (rec.idempotencyKey && rec.paymentId) {
        processedIdempotency.set(rec.idempotencyKey, rec);
        paymentById.set(rec.paymentId, rec);
      }
    }
  } catch {
    // Start fresh ledger if unreadable
  }
}

function schedulePersistLedger(): void {
  if (ledgerWriteTimer) return;
  ledgerWriteTimer = setTimeout(() => {
    ledgerWriteTimer = null;
    try {
      const records = Array.from(paymentById.values()).slice(-MAX_IN_MEMORY_LEDGER);
      const tmp = `${LEDGER_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(records), { mode: 0o600 });
      fs.renameSync(tmp, LEDGER_FILE);
    } catch {
      // Non-fatal disk sync failure
    }
  }, 400);
}

function upsertLedgerRecord(record: PaymentRequestRecord): void {
  if (processedIdempotency.size >= MAX_IN_MEMORY_LEDGER) {
    const oldestKey = processedIdempotency.keys().next().value;
    if (oldestKey) processedIdempotency.delete(oldestKey);
  }
  if (paymentById.size >= MAX_IN_MEMORY_LEDGER) {
    const oldestPid = paymentById.keys().next().value;
    if (oldestPid) paymentById.delete(oldestPid);
  }
  processedIdempotency.set(record.idempotencyKey, record);
  paymentById.set(record.paymentId, record);
  schedulePersistLedger();
}

loadPaymentLedger();

// =========================================================================
// Lightweight Firebase RS256 ID Token Verification (Zero IAM Required)
// =========================================================================

interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  emailVerified: boolean;
  isSuperadmin: boolean;
}

let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

async function fetchGoogleSecureTokenCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < certsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(
      'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
      { signal: controller.signal }
    );
    if (!res.ok) {
      throw new Error(`Cert fetch failed: ${res.status}`);
    }
    const cacheHeader = res.headers.get('cache-control') || '';
    const maxAgeMatch = cacheHeader.match(/max-age=(\d+)/i);
    const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
    const json = (await res.json()) as Record<string, string>;
    cachedCerts = json;
    certsExpiresAt = Date.now() + Math.max(300, maxAgeSec) * 1000;
    return cachedCerts;
  } finally {
    clearTimeout(timeout);
  }
}

function decodeBase64Url(segment: string): Buffer {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(padded, 'base64');
}

async function verifyFirebaseIdToken(rawToken: string): Promise<VerifiedFirebaseToken | null> {
  try {
    const parts = rawToken.split('.');
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(decodeBase64Url(headerB64).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256' || !header.kid) return null;

    const certs = await fetchGoogleSecureTokenCerts();
    let pem = certs[header.kid];
    if (!pem) {
      certsExpiresAt = 0;
      const refreshed = await fetchGoogleSecureTokenCerts();
      pem = refreshed[header.kid];
      if (!pem) return null;
    }

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const sigValid = verifier.verify(pem, decodeBase64Url(sigB64));
    if (!sigValid) return null;

    const payload = JSON.parse(decodeBase64Url(payloadB64).toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
    };

    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.aud !== FIREBASE_PROJECT_ID) return null;
    if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) return null;
    if (!payload.sub || payload.sub.length > 128) return null;
    if (!payload.exp || payload.exp <= nowSec) return null;
    if (!payload.iat || payload.iat > nowSec + 300) return null;

    const email = (payload.email || '').trim().toLowerCase();
    return {
      uid: payload.sub,
      email,
      emailVerified: Boolean(payload.email_verified),
      isSuperadmin: Boolean(payload.email_verified) && SUPERADMIN_EMAILS.has(email)
    };
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token.length > 20 ? token : null;
}

async function resolveStaffRoleFromToken(
  decoded: VerifiedFirebaseToken,
  rawToken: string
): Promise<{ isStaff: boolean; isEducationStaff: boolean; role: string }> {
  if (!decoded.emailVerified) {
    return { isStaff: false, isEducationStaff: false, role: 'learner' };
  }
  if (decoded.isSuperadmin) {
    return { isStaff: true, isEducationStaff: true, role: 'superadmin' };
  }
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/${encodeURIComponent(FIRESTORE_DB_ID)}/documents/staffRoles/${encodeURIComponent(decoded.uid)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${rawToken}` },
        signal: controller.signal
      });
      if (!res.ok) return { isStaff: false, isEducationStaff: false, role: 'learner' };
      const docJson = (await res.json()) as {
        fields?: {
          role?: { stringValue?: string };
          status?: { stringValue?: string };
        };
      };
      const status = docJson.fields?.status?.stringValue || '';
      const role = docJson.fields?.role?.stringValue || 'learner';
      if (status !== 'active') {
        return { isStaff: false, isEducationStaff: false, role: 'learner' };
      }
      const staffRoles = new Set([
        'superadmin',
        'admin',
        'course_manager',
        'instructor',
        'reviewer',
        'support_staff'
      ]);
      const eduRoles = new Set(['superadmin', 'admin', 'course_manager', 'instructor']);
      return {
        isStaff: staffRoles.has(role),
        isEducationStaff: eduRoles.has(role),
        role
      };
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return { isStaff: false, isEducationStaff: false, role: 'learner' };
  }
}

// =========================================================================
// Validated File Upload & Media Storage Helpers
// =========================================================================

type ServerUploadScope = 'submission' | 'course_media' | 'resource';

interface StoredFileMeta {
  fileId: string;
  scope: ServerUploadScope;
  ownerUid: string;
  ownerEmail: string;
  originalName: string;
  storedName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  courseId?: string;
  accessLevel?: VideoAccessLevel;
  storageProvider?: CloudStorageProvider;
  s3ObjectKey?: string;
  durationSeconds?: number;
  resolutionLabel?: string;
}

const VIDEO_EXTENSIONS = new Set(['.mp4', '.webm', '.mov', '.m4v']);
const MAX_HD_VIDEO_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB
const CHUNK_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const UPLOAD_POLICIES: Record<
  ServerUploadScope,
  { maxBytes: number; extensions: Set<string>; mimes: Set<string> }
> = {
  submission: {
    maxBytes: 10 * 1024 * 1024,
    extensions: new Set(['.pdf', '.txt', '.md', '.json', '.zip', '.docx', '.png', '.jpg', '.jpeg', '.webp']),
    mimes: new Set([
      'application/pdf',
      'text/plain',
      'text/markdown',
      'application/json',
      'application/zip',
      'application/x-zip-compressed',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'image/png',
      'image/jpeg',
      'image/webp'
    ])
  },
  course_media: {
    maxBytes: 25 * 1024 * 1024,
    extensions: new Set([
      '.png',
      '.jpg',
      '.jpeg',
      '.webp',
      '.gif',
      '.mp4',
      '.webm',
      '.mov',
      '.m4v',
      '.mp3',
      '.wav',
      '.ogg',
      '.m4a',
      '.vtt'
    ]),
    mimes: new Set([
      'image/png',
      'image/jpeg',
      'image/webp',
      'image/gif',
      'video/mp4',
      'video/webm',
      'video/quicktime',
      'video/x-m4v',
      'audio/mpeg',
      'audio/mp3',
      'audio/wav',
      'audio/x-wav',
      'audio/ogg',
      'audio/mp4',
      'text/vtt'
    ])
  },
  resource: {
    maxBytes: 10 * 1024 * 1024,
    extensions: new Set(['.pdf', '.md', '.txt', '.csv', '.json', '.zip', '.docx']),
    mimes: new Set([
      'application/pdf',
      'text/markdown',
      'text/plain',
      'text/csv',
      'application/json',
      'application/zip',
      'application/x-zip-compressed',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ])
  }
};

function ensureUploadsDir(): void {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOAD_SESSIONS_DIR)) {
    fs.mkdirSync(UPLOAD_SESSIONS_DIR, { recursive: true });
  }
}

function readUploadManifest(): Record<string, StoredFileMeta> {
  try {
    if (!fs.existsSync(UPLOAD_MANIFEST_FILE)) return {};
    return JSON.parse(fs.readFileSync(UPLOAD_MANIFEST_FILE, 'utf8')) as Record<string, StoredFileMeta>;
  } catch {
    return {};
  }
}

function writeUploadManifest(manifest: Record<string, StoredFileMeta>): void {
  ensureUploadsDir();
  fs.writeFileSync(UPLOAD_MANIFEST_FILE, JSON.stringify(manifest, null, 2), 'utf8');
}

function verifyBinaryMagicBytes(ext: string, buf: Buffer): boolean {
  if (buf.length < 4) {
    return ['.txt', '.md', '.csv', '.json'].includes(ext) && buf.length > 0;
  }
  if (ext === '.png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (ext === '.jpg' || ext === '.jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (ext === '.gif') {
    return buf.subarray(0, 4).toString('ascii') === 'GIF8';
  }
  if (ext === '.webp') {
    return (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (ext === '.pdf') {
    return buf.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  if (ext === '.zip' || ext === '.docx') {
    return buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 0x03 || buf[2] === 0x05);
  }
  if (ext === '.webm') {
    return buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
  }
  if (ext === '.mp4' || ext === '.m4a' || ext === '.m4v') {
    return buf.length >= 8 && buf.subarray(4, 8).toString('ascii') === 'ftyp';
  }
  if (ext === '.mov') {
    if (buf.length < 8) return false;
    const atom = buf.subarray(4, 8).toString('ascii');
    return atom === 'ftyp' || atom === 'moov' || atom === 'mdat' || atom === 'wide' || atom === 'free';
  }
  if (ext === '.ogg') {
    return buf.subarray(0, 4).toString('ascii') === 'OggS';
  }
  if (ext === '.wav') {
    return (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WAVE'
    );
  }
  if (ext === '.mp3') {
    return (
      (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) ||
      (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)
    );
  }
  if (ext === '.vtt') {
    const header = buf.subarray(0, Math.min(buf.length, 32)).toString('utf8').replace(/^\uFEFF/, '');
    return header.startsWith('WEBVTT') && !buf.includes(0x00);
  }
  if (['.txt', '.md', '.csv', '.json'].includes(ext)) {
    return !buf.includes(0x00);
  }
  return false;
}

function createDownloadSignature(fileId: string, expMs: number): string {
  return crypto
    .createHmac('sha256', getVaultCipherKey())
    .update(`${fileId}:${expMs}`)
    .digest('hex');
}

function verifyDownloadSignature(fileId: string, dlParam: string): boolean {
  const parts = dlParam.split('.');
  if (parts.length !== 2) return false;
  const expMs = Number(parts[0]);
  const sig = parts[1];
  if (!Number.isFinite(expMs) || expMs < Date.now() || !sig) return false;
  const expected = createDownloadSignature(fileId, expMs);
  if (sig.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(sig, 'utf8'), Buffer.from(expected, 'utf8'));
}

function createStreamSignature(fileId: string, expMs: number): string {
  return crypto
    .createHmac('sha256', getVaultCipherKey())
    .update(`vid:${fileId}:${expMs}`)
    .digest('hex');
}

function verifyStreamSignature(fileId: string, stParam: string): boolean {
  const parts = stParam.split('.');
  if (parts.length !== 2) return false;
  const expMs = Number(parts[0]);
  const sig = parts[1];
  if (!Number.isFinite(expMs) || expMs < Date.now() || !sig) return false;
  const expected = createStreamSignature(fileId, expMs);
  if (sig.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(sig, 'utf8'), Buffer.from(expected, 'utf8'));
}

// =========================================================================
// SSRF-Safe Public URL Validation & AWS SigV4 Object Storage Helpers
// =========================================================================

function isPrivateOrReservedHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.internal')) {
    return true;
  }
  if (host === '::1' || host === '0:0:0:0:0:0:0:1' || host === '0.0.0.0') {
    return true;
  }
  const ipType = net.isIP(host);
  if (ipType === 4) {
    const parts = host.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true; // link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  } else if (ipType === 6) {
    if (host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80')) {
      return true;
    }
  }
  return false;
}

function validatePublicHttpsUrl(rawUrl: string): { ok: true; url: URL } | { ok: false; error: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) return { ok: false, error: 'URL is required.' };
  try {
    const u = new URL(trimmed);
    if (u.protocol !== 'https:') {
      return { ok: false, error: 'Custom storage endpoints must use https://.' };
    }
    if (isPrivateOrReservedHost(u.hostname)) {
      return { ok: false, error: 'Private, loopback, or metadata hosts are not allowed.' };
    }
    return { ok: true, url: u };
  } catch {
    return { ok: false, error: 'Invalid HTTPS endpoint URL.' };
  }
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest();
}

function encodeS3Path(key: string): string {
  return key
    .split('/')
    .filter((seg) => seg.length > 0)
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

function encodeRfc3986(str: string): string {
  return encodeURIComponent(str).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

function getAmzTimestamps(now = new Date()): { amzDate: string; dateStamp: string } {
  const iso = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  return {
    amzDate: iso,
    dateStamp: iso.slice(0, 8)
  };
}

function getS3SigningKey(secretAccessKey: string, dateStamp: string, region: string): Buffer {
  const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, 's3');
  return hmacSha256(kService, 'aws4_request');
}

function buildS3Target(
  cfg: EffectiveGatewayConfig['cloudStorage'],
  objectKey?: string
): { endpointUrl: URL; hostHeader: string; canonicalUri: string; port?: number } {
  const checked = validatePublicHttpsUrl(cfg.s3Endpoint);
  if (!checked.ok) {
    throw new Error(checked.error);
  }
  const u = checked.url;
  const basePath = u.pathname.replace(/\/+$/, '');
  const encodedKey = objectKey ? encodeS3Path(objectKey) : '';
  if (cfg.s3ForcePathStyle) {
    const canonicalUri = `${basePath}/${encodeURIComponent(cfg.s3Bucket)}${encodedKey ? `/${encodedKey}` : ''}`;
    return {
      endpointUrl: u,
      hostHeader: u.host,
      canonicalUri: canonicalUri.startsWith('/') ? canonicalUri : `/${canonicalUri}`,
      port: u.port ? Number(u.port) : undefined
    };
  }
  const hostHeader = `${cfg.s3Bucket}.${u.host}`;
  const canonicalUri = `${basePath}/${encodedKey}`;
  return {
    endpointUrl: u,
    hostHeader,
    canonicalUri: canonicalUri.startsWith('/') ? canonicalUri : `/${canonicalUri}`,
    port: u.port ? Number(u.port) : undefined
  };
}

function buildSigV4Headers(params: {
  method: string;
  hostHeader: string;
  canonicalUri: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  extraHeaders?: Record<string, string>;
}): Record<string, string> {
  const { amzDate, dateStamp } = getAmzTimestamps();
  const payloadHash = 'UNSIGNED-PAYLOAD';
  const hdrs: Record<string, string> = {
    host: params.hostHeader,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate
  };
  if (params.extraHeaders) {
    for (const [k, v] of Object.entries(params.extraHeaders)) {
      hdrs[k.toLowerCase()] = v;
    }
  }
  const sortedKeys = Object.keys(hdrs).sort();
  const canonicalHeaders = sortedKeys.map((k) => `${k}:${hdrs[k].trim()}\n`).join('');
  const signedHeaders = sortedKeys.join(';');
  const canonicalRequest = [
    params.method.toUpperCase(),
    params.canonicalUri,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash
  ].join('\n');

  const region = params.region || 'auto';
  const scope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256Hex(canonicalRequest)].join('\n');
  const sigKey = getS3SigningKey(params.secretAccessKey, dateStamp, region);
  const signature = hmacSha256(sigKey, stringToSign).toString('hex');
  hdrs['authorization'] =
    `AWS4-HMAC-SHA256 Credential=${params.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  return hdrs;
}

function createS3PresignedGetUrl(
  cfg: EffectiveGatewayConfig['cloudStorage'],
  objectKey: string,
  ttlSeconds: number,
  originalName?: string
): string {
  const target = buildS3Target(cfg, objectKey);
  const { amzDate, dateStamp } = getAmzTimestamps();
  const region = cfg.s3Region || 'auto';
  const scope = `${dateStamp}/${region}/s3/aws4_request`;
  const expires = Math.max(60, Math.min(86400, Math.floor(ttlSeconds || 900)));

  const queryParams: Array<[string, string]> = [
    ['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'],
    ['X-Amz-Credential', `${cfg.s3AccessKeyId}/${scope}`],
    ['X-Amz-Date', amzDate],
    ['X-Amz-Expires', String(expires)],
    ['X-Amz-SignedHeaders', 'host']
  ];
  if (originalName) {
    const safeName = originalName.replace(/"/g, '').slice(0, 120);
    queryParams.push(['response-content-disposition', `inline; filename="${safeName}"`]);
  }
  queryParams.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const canonicalQuery = queryParams
    .map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`)
    .join('&');

  const canonicalRequest = [
    'GET',
    target.canonicalUri,
    canonicalQuery,
    `host:${target.hostHeader}\n`,
    'host',
    'UNSIGNED-PAYLOAD'
  ].join('\n');

  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256Hex(canonicalRequest)].join('\n');
  const sigKey = getS3SigningKey(cfg.s3SecretAccessKey, dateStamp, region);
  const signature = hmacSha256(sigKey, stringToSign).toString('hex');

  return `https://${target.hostHeader}${target.canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

async function uploadFileToS3(params: {
  cfg: EffectiveGatewayConfig['cloudStorage'];
  objectKey: string;
  filePath: string;
  contentType: string;
  sizeBytes: number;
}): Promise<void> {
  const target = buildS3Target(params.cfg, params.objectKey);
  const signedHeaders = buildSigV4Headers({
    method: 'PUT',
    hostHeader: target.hostHeader,
    canonicalUri: target.canonicalUri,
    region: params.cfg.s3Region || 'auto',
    accessKeyId: params.cfg.s3AccessKeyId,
    secretAccessKey: params.cfg.s3SecretAccessKey,
    extraHeaders: {
      'content-type': params.contentType,
      'content-length': String(params.sizeBytes)
    }
  });

  await new Promise<void>((resolve, reject) => {
    const req = https.request(
      {
        hostname: params.cfg.s3ForcePathStyle
          ? target.endpointUrl.hostname
          : target.hostHeader.split(':')[0],
        port: target.port || 443,
        path: target.canonicalUri,
        method: 'PUT',
        headers: signedHeaders,
        timeout: 120_000
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (d: Buffer) => chunks.push(d));
        res.on('end', () => {
          if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
            resolve();
          } else {
            const errTxt = Buffer.concat(chunks).toString('utf8').slice(0, 180);
            reject(new Error(`S3 upload HTTP ${res.statusCode || 500}: ${errTxt}`));
          }
        });
      }
    );
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy(new Error('S3 upload timed out'));
    });
    const stream = fs.createReadStream(params.filePath);
    stream.on('error', reject);
    stream.pipe(req);
  });
}

async function headS3Bucket(
  cfg: EffectiveGatewayConfig['cloudStorage']
): Promise<{ ok: boolean; message: string }> {
  try {
    const target = buildS3Target(cfg);
    const signedHeaders = buildSigV4Headers({
      method: 'HEAD',
      hostHeader: target.hostHeader,
      canonicalUri: target.canonicalUri,
      region: cfg.s3Region || 'auto',
      accessKeyId: cfg.s3AccessKeyId,
      secretAccessKey: cfg.s3SecretAccessKey
    });

    return await new Promise((resolve) => {
      const req = https.request(
        {
          hostname: cfg.s3ForcePathStyle
            ? target.endpointUrl.hostname
            : target.hostHeader.split(':')[0],
          port: target.port || 443,
          path: target.canonicalUri,
          method: 'HEAD',
          headers: signedHeaders,
          timeout: 8000
        },
        (res) => {
          res.resume();
          if (res.statusCode === 200) {
            resolve({
              ok: true,
              message: `Connected to S3 bucket "${cfg.s3Bucket}" (${cfg.s3Region || 'auto'}). SigV4 handshake verified.`
            });
          } else if (res.statusCode === 403) {
            resolve({
              ok: false,
              message: `Bucket "${cfg.s3Bucket}" responded 403 Forbidden. Check Access Key / Secret Key permissions.`
            });
          } else if (res.statusCode === 404) {
            resolve({
              ok: false,
              message: `Bucket "${cfg.s3Bucket}" not found (HTTP 404) at configured endpoint.`
            });
          } else {
            resolve({
              ok: false,
              message: `Storage endpoint returned HTTP ${res.statusCode || 'unknown'}.`
            });
          }
        }
      );
      req.on('error', (err) => {
        resolve({ ok: false, message: `Connection failed: ${err.message}` });
      });
      req.on('timeout', () => {
        req.destroy();
        resolve({ ok: false, message: 'Cloud storage connection timed out.' });
      });
      req.end();
    });
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Invalid S3 configuration.'
    };
  }
}

async function deleteS3Object(
  cfg: EffectiveGatewayConfig['cloudStorage'],
  objectKey: string
): Promise<void> {
  const target = buildS3Target(cfg, objectKey);
  const signedHeaders = buildSigV4Headers({
    method: 'DELETE',
    hostHeader: target.hostHeader,
    canonicalUri: target.canonicalUri,
    region: cfg.s3Region || 'auto',
    accessKeyId: cfg.s3AccessKeyId,
    secretAccessKey: cfg.s3SecretAccessKey
  });
  await new Promise<void>((resolve, reject) => {
    const req = https.request(
      {
        hostname: cfg.s3ForcePathStyle
          ? target.endpointUrl.hostname
          : target.hostHeader.split(':')[0],
        port: target.port || 443,
        path: target.canonicalUri,
        method: 'DELETE',
        headers: signedHeaders,
        timeout: 8000
      },
      (res) => {
        res.resume();
        resolve();
      }
    );
    req.on('error', reject);
    req.end();
  });
}

// =========================================================================
// Sliding-Window Rate Limiter & Concurrency Telemetry
// =========================================================================

interface RateBucket {
  hits: number[];
}

const rateBuckets = new Map<string, RateBucket>();

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

setInterval(() => {
  const cutoff = Date.now() - 120_000;
  for (const [key, bucket] of rateBuckets.entries()) {
    bucket.hits = bucket.hits.filter((ts) => ts > cutoff);
    if (bucket.hits.length === 0) {
      rateBuckets.delete(key);
    }
  }
}, 60_000).unref();

const metricsState = {
  startedAtMs: Date.now(),
  inFlight: 0,
  peakConcurrent: 0,
  totalRequests: 0,
  apiRequests: 0,
  totalErrors5xx: 0,
  rateLimited429: 0,
  latenciesMs: [] as number[]
};

function recordLatency(ms: number): void {
  metricsState.latenciesMs.push(ms);
  if (metricsState.latenciesMs.length > 500) {
    metricsState.latenciesMs.shift();
  }
}

function createRateLimiter(scope: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = getClientIp(req);
    const key = `${scope}:${ip}`;
    const now = Date.now();
    const cutoff = now - windowMs;
    const bucket = rateBuckets.get(key) ?? { hits: [] };
    bucket.hits = bucket.hits.filter((t) => t > cutoff);

    if (bucket.hits.length >= maxRequests) {
      metricsState.rateLimited429 += 1;
      res.setHeader('Retry-After', String(Math.ceil(windowMs / 1000)));
      res.status(429).json({
        error: 'Too many requests from this network. Please wait a moment and try again.'
      });
      return;
    }

    bucket.hits.push(now);
    rateBuckets.set(key, bucket);
    next();
  };
}

// =========================================================================
// MTN MoMo Collection Gateway Helpers (Only runs when Superadmin enables)
// =========================================================================

function getMomoBaseUrl(env: 'sandbox' | 'production'): string {
  return env === 'production'
    ? 'https://proxy.momoapi.mtn.com'
    : 'https://sandbox.momodeveloper.mtn.com';
}

async function fetchMomoAccessToken(
  cfg: EffectiveGatewayConfig['momo']
): Promise<{ token?: string; error?: string }> {
  const baseUrl = getMomoBaseUrl(cfg.environment);
  const basic = Buffer.from(`${cfg.apiUser}:${cfg.apiKey}`).toString('base64');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(`${baseUrl}/collection/token/`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basic}`,
        'Ocp-Apim-Subscription-Key': cfg.subscriptionKey
      },
      signal: controller.signal
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      return { error: `MTN token HTTP ${res.status}${txt ? `: ${txt.slice(0, 140)}` : ''}` };
    }
    const json = (await res.json()) as { access_token?: string };
    if (!json.access_token) return { error: 'MTN MoMo token missing access_token field.' };
    return { token: json.access_token };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'MTN MoMo connection timeout' };
  } finally {
    clearTimeout(timer);
  }
}

async function dispatchMomoRequestToPay(params: {
  cfg: EffectiveGatewayConfig['momo'];
  referenceId: string;
  externalId: string;
  msisdn250: string;
  amountRwf: number;
  courseId: string;
}): Promise<{ accepted: boolean; reason?: string }> {
  const tokenRes = await fetchMomoAccessToken(params.cfg);
  if (!tokenRes.token) {
    return { accepted: false, reason: tokenRes.error || 'Token failure' };
  }
  const baseUrl = getMomoBaseUrl(params.cfg.environment);
  const targetEnv = params.cfg.environment === 'production' ? 'mtnrwanda' : 'sandbox';
  const currency =
    params.cfg.environment === 'sandbox' && params.cfg.targetCurrency === 'RWF'
      ? 'EUR'
      : params.cfg.targetCurrency;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);
  try {
    const res = await fetch(`${baseUrl}/collection/v1_0/requesttopay`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenRes.token}`,
        'X-Reference-Id': params.referenceId,
        'X-Target-Environment': targetEnv,
        'Ocp-Apim-Subscription-Key': params.cfg.subscriptionKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        amount: String(params.amountRwf),
        currency,
        externalId: params.externalId,
        payer: {
          partyIdType: 'MSISDN',
          partyId: params.msisdn250
        },
        payerMessage: `AI Education Rwanda: ${params.courseId}`,
        payeeNote: params.externalId
      }),
      signal: controller.signal
    });
    if (res.status === 202 || res.ok) {
      return { accepted: true };
    }
    const errText = await res.text().catch(() => '');
    return { accepted: false, reason: `MoMo RequestToPay HTTP ${res.status}: ${errText.slice(0, 140)}` };
  } catch (err) {
    return { accepted: false, reason: err instanceof Error ? err.message : 'RequestToPay failed' };
  } finally {
    clearTimeout(timer);
  }
}

// =========================================================================
// Helpers
// =========================================================================

function normalizeRwandaPhone(rawPhone: string): string | null {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.startsWith('250') && digits.length === 12) {
    return digits.slice(3);
  }
  if (digits.startsWith('07') && digits.length === 10) {
    return digits.slice(1);
  }
  if (digits.startsWith('7') && digits.length === 9) {
    return digits;
  }
  return null;
}

function maskPhone(localNineDigits: string): string {
  return `+250 ${localNineDigits.slice(0, 3)} *** ${localNineDigits.slice(-2)}`;
}

function normalizeInternationalPhoneForSms(rawPhone: string): string | null {
  const rwandaLocal = normalizeRwandaPhone(rawPhone);
  if (rwandaLocal) return `+250${rwandaLocal}`;
  const cleaned = rawPhone.replace(/[\s\-().]/g, '');
  if (/^\+[1-9]\d{7,14}$/.test(cleaned)) {
    return cleaned;
  }
  return null;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function sendEmailMessage(params: {
  cfg: EffectiveGatewayConfig['email'];
  to: string;
  subject: string;
  textBody: string;
  htmlBody: string;
}): Promise<{ ok: boolean; error?: string }> {
  const { cfg, to, subject, textBody, htmlBody } = params;
  const recipient = to.trim();
  if (!recipient || !recipient.includes('@')) {
    return { ok: false, error: 'Invalid email address.' };
  }
  const fromAddr = cfg.fromEmail || cfg.smtpUser || 'AI Education Rwanda <notifications@aieducation.rw>';

  if (cfg.provider === 'resend') {
    if (!cfg.apiKey) {
      return { ok: false, error: 'Resend API key is not configured.' };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: fromAddr,
          to: [recipient],
          subject,
          text: textBody,
          html: htmlBody
        }),
        signal: controller.signal
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return { ok: false, error: `Resend HTTP ${res.status}: ${errText.slice(0, 140)}` };
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Resend request failed.' };
    } finally {
      clearTimeout(timer);
    }
  }

  if (!cfg.smtpHost) {
    return { ok: false, error: 'SMTP host is not configured.' };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: cfg.smtpHost,
      port: cfg.smtpPort || 587,
      secure: (cfg.smtpPort || 587) === 465,
      ...(cfg.smtpUser
        ? {
            auth: {
              user: cfg.smtpUser,
              pass: cfg.smtpPass
            }
          }
        : {})
    });
    await transporter.sendMail({
      from: fromAddr,
      to: recipient,
      subject,
      text: textBody,
      html: htmlBody
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'SMTP delivery failed.' };
  }
}

async function sendSmsMessage(params: {
  cfg: EffectiveGatewayConfig['sms'];
  toPhone: string;
  message: string;
}): Promise<{ ok: boolean; error?: string }> {
  const { cfg, toPhone, message } = params;
  const normalizedPhone = normalizeInternationalPhoneForSms(toPhone);
  if (!normalizedPhone) {
    return { ok: false, error: `Invalid mobile number format: ${toPhone}` };
  }
  const cleanMsg = message.trim().slice(0, 480);
  if (!cleanMsg) {
    return { ok: false, error: 'SMS message body is empty.' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    if (cfg.provider === 'africastalking') {
      if (!cfg.apiKey || !cfg.username) {
        return { ok: false, error: "Africa's Talking username and API key are required." };
      }
      const form = new URLSearchParams({
        username: cfg.username,
        to: normalizedPhone,
        message: cleanMsg
      });
      if (cfg.senderId) {
        form.set('from', cfg.senderId);
      }
      const endpoint =
        cfg.username.toLowerCase() === 'sandbox'
          ? 'https://api.sandbox.africastalking.com/version1/messaging'
          : 'https://api.africastalking.com/version1/messaging';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          apiKey: cfg.apiKey,
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: form.toString(),
        signal: controller.signal
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return { ok: false, error: `Africa's Talking HTTP ${res.status}: ${errText.slice(0, 140)}` };
      }
      return { ok: true };
    }

    if (cfg.provider === 'twilio') {
      if (!cfg.username || !cfg.apiKey || !cfg.senderId) {
        return { ok: false, error: 'Twilio Account SID, Auth Token, and Sender ID/From number are required.' };
      }
      const basic = Buffer.from(`${cfg.username}:${cfg.apiKey}`).toString('base64');
      const form = new URLSearchParams({
        To: normalizedPhone,
        From: cfg.senderId,
        Body: cleanMsg
      });
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(cfg.username)}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${basic}`,
            'Content-Type': 'application/x-www-form-urlencoded'
          },
          body: form.toString(),
          signal: controller.signal
        }
      );
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return { ok: false, error: `Twilio HTTP ${res.status}: ${errText.slice(0, 140)}` };
      }
      return { ok: true };
    }

    // Custom webhook SMS provider (username holds endpoint URL)
    if (!cfg.username.startsWith('http://') && !cfg.username.startsWith('https://')) {
      return { ok: false, error: 'Custom SMS provider requires an https:// endpoint URL in Username / URL field.' };
    }
    const res = await fetch(cfg.username, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {})
      },
      body: JSON.stringify({
        to: normalizedPhone,
        senderId: cfg.senderId || 'AI-EDU-RW',
        message: cleanMsg
      }),
      signal: controller.signal
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return { ok: false, error: `Custom SMS HTTP ${res.status}: ${errText.slice(0, 140)}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'SMS request failed.' };
  } finally {
    clearTimeout(timer);
  }
}

// =========================================================================
// Express Server Setup
// =========================================================================

async function startServer() {
  const app = express();
  app.set('trust proxy', true);

  // iFrame-safe security headers + concurrency & latency instrumentation
  app.use((req, res, next) => {
    const startNs = process.hrtime.bigint();
    metricsState.inFlight += 1;
    metricsState.totalRequests += 1;
    if (req.path.startsWith('/api/')) {
      metricsState.apiRequests += 1;
    }
    if (metricsState.inFlight > metricsState.peakConcurrent) {
      metricsState.peakConcurrent = metricsState.inFlight;
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

    res.on('finish', () => {
      metricsState.inFlight = Math.max(0, metricsState.inFlight - 1);
      if (res.statusCode >= 500) {
        metricsState.totalErrors5xx += 1;
      }
      const elapsedMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
      recordLatency(Number(elapsedMs.toFixed(2)));
    });

    next();
  });

  // Lightweight gzip compression for JSON & text payloads > 1KB (never compress video/file streams)
  app.use((req, res, next) => {
    const acceptEncoding = String(req.headers['accept-encoding'] || '');
    if (
      !acceptEncoding.includes('gzip') ||
      !req.path.startsWith('/api/') ||
      req.path.startsWith('/api/videos/') ||
      req.path.startsWith('/api/files/')
    ) {
      next();
      return;
    }
    const origJson = res.json.bind(res);
    res.json = ((body: unknown) => {
      const jsonStr = JSON.stringify(body);
      if (jsonStr.length < 1024) {
        return origJson(body);
      }
      zlib.gzip(Buffer.from(jsonStr, 'utf8'), (err, compressed) => {
        if (err || res.headersSent) {
          if (!res.headersSent) origJson(body);
          return;
        }
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.send(compressed);
      });
      return res;
    }) as Response['json'];
    next();
  });

  const uploadJsonParser = express.json({ limit: '36mb' });
  const defaultJsonParser = express.json({ limit: '256kb' });
  app.use((req, res, next) => {
    if (
      req.path.startsWith('/api/media/upload-sessions/') &&
      req.path.endsWith('/chunk')
    ) {
      next();
      return;
    }
    if (req.path === '/api/uploads') {
      uploadJsonParser(req, res, next);
    } else {
      defaultJsonParser(req, res, next);
    }
  });

  const globalApiLimiter = createRateLimiter('api_global', 240, 60_000);
  const mediaStreamLimiter = createRateLimiter('media_stream', 1500, 60_000);
  app.use('/api', (req, res, next) => {
    if (
      req.path.startsWith('/videos/') ||
      req.path.startsWith('/media/upload-sessions/')
    ) {
      mediaStreamLimiter(req, res, next);
      return;
    }
    globalApiLimiter(req, res, next);
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'ai-education-rwanda',
      projectId: FIREBASE_PROJECT_ID,
      timestamp: new Date().toISOString()
    });
  });

  // Cached runtime metadata endpoint for high-traffic public clients
  app.get('/api/public/runtime', (_req, res) => {
    const statusFlags = getIntegrationStatus();
    const payload = {
      platform: 'AI Education Rwanda',
      version: '2.0.0',
      languages: ['en', 'rw'],
      integrations: statusFlags
    };
    const etag = `"${crypto.createHash('sha1').update(JSON.stringify(payload)).digest('hex')}"`;
    res.setHeader('Cache-Control', 'public, max-age=30');
    res.setHeader('ETag', etag);
    if (_req.headers['if-none-match'] === etag) {
      res.status(304).end();
      return;
    }
    res.json(payload);
  });

  /**
   * Reports whether external payment/communication provider credentials
   * are configured in encrypted vault or server env vars. Never leaks secrets.
   */
  app.get('/api/integrations/status', (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=15');
    res.json(getIntegrationStatus());
  });

  /**
   * Rate-limited public inquiry & waitlist pre-check endpoint
   */
  app.post('/api/inquiries', createRateLimiter('inquiries', 12, 60_000), (req, res) => {
    const body = req.body as { name?: string; email?: string; type?: string };
    const name = (body.name || '').trim();
    const email = (body.email || '').trim();
    if (!name || name.length > 120 || !email || !email.includes('@') || email.length > 200) {
      res.status(400).json({ error: 'Valid name and email address are required.' });
      return;
    }
    res.json({ accepted: true });
  });

  /**
   * Idempotent Mobile Money request endpoint (MTN MoMo & Airtel Money).
   * Requires a verified Firebase ID token matching body.userId.
   */
  app.post(
    '/api/payments/verify',
    createRateLimiter('payments_verify', 20, 60_000),
    async (req, res) => {
      const tokenStr = extractBearerToken(req);
      if (!tokenStr) {
        res.status(401).json({ error: 'Authentication required to submit payments.' });
        return;
      }
      const decoded = await verifyFirebaseIdToken(tokenStr);
      if (!decoded) {
        res.status(401).json({ error: 'Valid account token required.' });
        return;
      }

      const body = req.body as {
        userId?: string;
        courseId?: string;
        provider?: string;
        phone?: string;
        amountRwf?: number;
        originalAmountRwf?: number;
        discountRwf?: number;
        couponCode?: string;
        referralCode?: string;
        idempotencyKey?: string;
      };

      if (body.userId !== decoded.uid && !decoded.isSuperadmin) {
        res.status(403).json({ error: 'User identity mismatch on payment request.' });
        return;
      }

      if (!body.userId || !body.courseId || !body.provider || !body.phone || !body.idempotencyKey) {
        res.status(400).json({ error: 'Missing required payment fields.' });
        return;
      }

      if (body.provider !== 'mtn_momo' && body.provider !== 'airtel_money') {
        res
          .status(400)
          .json({ error: 'Unsupported payment provider. Choose MTN MoMo or Airtel Money.' });
        return;
      }

      const amount = Number(body.amountRwf ?? 0);
      const originalAmount = Number(body.originalAmountRwf ?? amount);
      const discount = Number(body.discountRwf ?? 0);
      const couponCode =
        typeof body.couponCode === 'string' ? body.couponCode.trim().toUpperCase() : '';
      const referralCode =
        typeof body.referralCode === 'string' ? body.referralCode.trim().toUpperCase() : '';

      const hasPromoOrReferral = Boolean(couponCode || referralCode);
      const isValidDiscounted =
        hasPromoOrReferral &&
        Number.isFinite(discount) &&
        discount > 0 &&
        Number.isFinite(originalAmount) &&
        originalAmount >= 1000 &&
        amount === Math.max(0, originalAmount - discount) &&
        (amount === 0 || amount >= 100);

      const isValidCouponZero = amount === 0 && isValidDiscounted;

      if (!Number.isFinite(amount) || amount < 0 || (!isValidDiscounted && amount < 1000)) {
        res.status(400).json({ error: 'Invalid course enrollment amount.' });
        return;
      }

      const existing = processedIdempotency.get(body.idempotencyKey);
      if (existing) {
        res.json({ idempotentReplay: true, payment: existing });
        return;
      }

      const normalized = normalizeRwandaPhone(body.phone);
      if (!normalized) {
        res.status(400).json({
          error: 'Enter a valid Rwanda mobile number (e.g. 0788 123 456 or 0738 123 456).'
        });
        return;
      }

      const prefix = normalized.slice(0, 2);
      if (body.provider === 'mtn_momo' && prefix !== '78' && prefix !== '79') {
        res.status(400).json({ error: 'MTN MoMo requires a 078 or 079 mobile number.' });
        return;
      }
      if (body.provider === 'airtel_money' && prefix !== '72' && prefix !== '73') {
        res.status(400).json({ error: 'Airtel Money requires a 072 or 073 mobile number.' });
        return;
      }

      const eff = getEffectiveGatewayConfig();
      const shortHash = crypto
        .createHash('sha256')
        .update(`${body.idempotencyKey}:${body.userId}:${body.courseId}`)
        .digest('hex')
        .slice(0, 10)
        .toUpperCase();

      const paymentId = `pay_${shortHash}`;
      const transactionRef = `${body.provider === 'mtn_momo' ? 'MOMO' : 'AIRTEL'}-${shortHash}`;
      const msisdn250 = `250${normalized}`;

      let status: 'pending' | 'verified' = 'pending';
      let integrationActive = false;
      let verificationMode: PaymentRequestRecord['verificationMode'] = 'manual_review_required';
      let externalReferenceId: string | undefined;
      let gatewayMessage: string | undefined;

      if (!isValidCouponZero && body.provider === 'mtn_momo' && eff.momo.enabled) {
        integrationActive = true;
        externalReferenceId = crypto.randomUUID();
        const rtp = await dispatchMomoRequestToPay({
          cfg: eff.momo,
          referenceId: externalReferenceId,
          externalId: transactionRef,
          msisdn250,
          amountRwf: amount,
          courseId: body.courseId
        });
        if (rtp.accepted) {
          verificationMode = 'gateway_awaiting_pin';
          gatewayMessage = 'MTN MoMo Request-to-Pay dispatched. Confirm prompt on your handset.';
        } else {
          verificationMode = 'manual_review_required';
          gatewayMessage = `Gateway fallback to manual verification (${rtp.reason || 'unavailable'}).`;
        }
      } else if (!isValidCouponZero && body.provider === 'airtel_money' && eff.airtel.enabled) {
        integrationActive = true;
        verificationMode = 'gateway_awaiting_pin';
        gatewayMessage = 'Airtel Money request queued for callback verification.';
      }

      const record: PaymentRequestRecord = {
        paymentId,
        idempotencyKey: body.idempotencyKey,
        provider: body.provider,
        phoneMasked: maskPhone(normalized),
        amountRwf: amount,
        ...(Number.isFinite(originalAmount) && originalAmount > 0
          ? { originalAmountRwf: originalAmount }
          : {}),
        ...(discount > 0 ? { discountRwf: discount } : {}),
        ...(couponCode ? { couponCode } : {}),
        ...(referralCode ? { referralCode } : {}),
        courseId: body.courseId,
        userId: body.userId,
        transactionRef,
        ...(externalReferenceId ? { externalReferenceId } : {}),
        status,
        integrationActive,
        verificationMode,
        ...(gatewayMessage ? { gatewayMessage } : {}),
        createdAt: new Date().toISOString()
      };

      upsertLedgerRecord(record);
      res.json({ idempotentReplay: false, payment: record });
    }
  );

  app.get('/api/payments/status/:paymentId', async (req, res) => {
    const tokenStr = extractBearerToken(req);
    if (!tokenStr) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const decoded = await verifyFirebaseIdToken(tokenStr);
    if (!decoded) {
      res.status(401).json({ error: 'Invalid authentication token.' });
      return;
    }
    const record = paymentById.get(req.params.paymentId);
    if (!record) {
      res.status(404).json({ error: 'Payment record not found in ledger.' });
      return;
    }
    if (record.userId !== decoded.uid && !decoded.isSuperadmin) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    res.json({ payment: record });
  });

  // MTN MoMo & Airtel Money Async Webhook Endpoints
  app.post('/api/webhooks/momo', (req, res) => {
    const eff = getEffectiveGatewayConfig();
    if (eff.momo.callbackSecret) {
      const provided =
        String(req.headers['x-callback-secret'] || req.headers['x-momo-signature'] || '');
      if (provided !== eff.momo.callbackSecret) {
        res.status(401).json({ error: 'Invalid MoMo webhook signature.' });
        return;
      }
    }
    const payload = req.body as {
      externalId?: string;
      status?: string;
      financialTransactionId?: string;
    };
    const match = Array.from(paymentById.values()).find(
      (p) => p.transactionRef === payload.externalId
    );
    if (match) {
      const upper = String(payload.status || '').toUpperCase();
      if (upper === 'SUCCESSFUL') {
        match.status = 'verified';
        match.verificationMode = 'live_gateway';
      } else if (upper === 'FAILED' || upper === 'REJECTED') {
        match.status = 'failed';
      }
      match.updatedAt = new Date().toISOString();
      upsertLedgerRecord(match);
    }
    res.json({ received: true });
  });

  app.post('/api/webhooks/airtel', (req, res) => {
    const eff = getEffectiveGatewayConfig();
    if (eff.airtel.callbackSecret) {
      const provided = String(req.headers['x-callback-secret'] || '');
      if (provided !== eff.airtel.callbackSecret) {
        res.status(401).json({ error: 'Invalid Airtel webhook signature.' });
        return;
      }
    }
    res.json({ received: true });
  });

  // =========================================================================
  // Validated File Upload & Role-Based Media Delivery APIs
  // =========================================================================

  app.post(
    '/api/uploads',
    createRateLimiter('file_uploads', 30, 60_000),
    async (req, res) => {
      const tokenStr = extractBearerToken(req);
      if (!tokenStr) {
        res.status(401).json({ error: 'Authentication required to upload files.' });
        return;
      }
      const decoded = await verifyFirebaseIdToken(tokenStr);
      if (!decoded) {
        res.status(401).json({ error: 'Valid account token required.' });
        return;
      }

      const body = req.body as {
        scope?: string;
        filename?: string;
        mimeType?: string;
        dataBase64?: string;
      };

      const scope = body.scope as ServerUploadScope | undefined;
      if (scope !== 'submission' && scope !== 'course_media' && scope !== 'resource') {
        res.status(400).json({ error: 'Invalid upload scope.' });
        return;
      }

      if (scope === 'course_media' || scope === 'resource') {
        const staffInfo = await resolveStaffRoleFromToken(decoded, tokenStr);
        if (!staffInfo.isEducationStaff) {
          res.status(403).json({
            error: 'Education staff privileges required to upload course media or resources.'
          });
          return;
        }
      }

      const rawName = path.basename(String(body.filename || '').trim());
      const ext = path.extname(rawName).toLowerCase();
      const policy = UPLOAD_POLICIES[scope];
      if (!rawName || !ext || !policy.extensions.has(ext)) {
        res.status(400).json({
          error: `Unsupported or missing file extension. Allowed: ${Array.from(policy.extensions).join(', ')}`
        });
        return;
      }

      const mimeType = String(body.mimeType || '').trim().toLowerCase();
      if (mimeType && mimeType !== 'application/octet-stream' && !policy.mimes.has(mimeType)) {
        res.status(400).json({ error: `Unsupported MIME type: ${mimeType}` });
        return;
      }

      if (typeof body.dataBase64 !== 'string' || body.dataBase64.length === 0) {
        res.status(400).json({ error: 'File payload dataBase64 is required.' });
        return;
      }

      const cleanBase64 = body.dataBase64.replace(/^data:[^;]+;base64,/, '');
      const buf = Buffer.from(cleanBase64, 'base64');
      if (buf.length === 0) {
        res.status(400).json({ error: 'Uploaded file is empty.' });
        return;
      }
      if (buf.length > policy.maxBytes) {
        res.status(400).json({
          error: `File size (${(buf.length / (1024 * 1024)).toFixed(1)} MB) exceeds maximum allowed (${Math.round(policy.maxBytes / (1024 * 1024))} MB).`
        });
        return;
      }
      if (!verifyBinaryMagicBytes(ext, buf)) {
        res.status(400).json({
          error: 'File contents do not match the declared file extension.'
        });
        return;
      }

      const fileId = `file_${crypto.randomBytes(10).toString('hex')}`;
      const storedName = `${fileId}${ext}`;
      ensureUploadsDir();
      fs.writeFileSync(path.join(UPLOADS_DIR, storedName), buf);

      const safeMime =
        mimeType && policy.mimes.has(mimeType)
          ? mimeType
          : ext === '.pdf'
            ? 'application/pdf'
            : ext === '.png'
              ? 'image/png'
              : ext === '.jpg' || ext === '.jpeg'
                ? 'image/jpeg'
                : ext === '.mp4'
                  ? 'video/mp4'
                  : ext === '.mp3'
                    ? 'audio/mpeg'
                    : 'application/octet-stream';

      const meta: StoredFileMeta = {
        fileId,
        scope,
        ownerUid: decoded.uid,
        ownerEmail: decoded.email,
        originalName: rawName.replace(/[^a-zA-Z0-9._\- ]+/g, '_').slice(0, 120),
        storedName,
        mimeType: safeMime,
        sizeBytes: buf.length,
        createdAt: new Date().toISOString(),
        accessLevel: 'sample_public',
        storageProvider: 'server_stream'
      };

      const manifest = readUploadManifest();
      manifest[fileId] = meta;
      writeUploadManifest(manifest);

      res.status(201).json({
        file: {
          fileId,
          url: `/api/files/${fileId}`,
          streamUrl: `/api/videos/${fileId}/stream`,
          filename: meta.originalName,
          mimeType: meta.mimeType,
          sizeBytes: meta.sizeBytes,
          scope: meta.scope,
          storageProvider: meta.storageProvider
        }
      });
    }
  );

  // =========================================================================
  // High-Definition Chunked Binary Upload Sessions (Up to 2 GB)
  // =========================================================================

  interface UploadSessionRecord {
    sessionId: string;
    ownerUid: string;
    ownerEmail: string;
    filename: string;
    ext: string;
    mimeType: string;
    totalBytes: number;
    courseId: string;
    accessLevel: VideoAccessLevel;
    durationSeconds?: number;
    resolutionLabel?: string;
    createdAtMs: number;
  }

  function cleanupExpiredUploadSessions(): void {
    try {
      ensureUploadsDir();
      const cutoff = Date.now() - 6 * 60 * 60 * 1000;
      for (const entry of fs.readdirSync(UPLOAD_SESSIONS_DIR)) {
        const full = path.resolve(UPLOAD_SESSIONS_DIR, entry);
        const st = fs.statSync(full);
        if (st.mtimeMs < cutoff) {
          fs.unlinkSync(full);
        }
      }
    } catch {
      // Non-fatal cleanup error
    }
  }

  app.post('/api/media/upload-sessions', async (req, res) => {
    const tokenStr = extractBearerToken(req);
    if (!tokenStr) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const decoded = await verifyFirebaseIdToken(tokenStr);
    if (!decoded) {
      res.status(401).json({ error: 'Valid account token required.' });
      return;
    }
    const staffInfo = await resolveStaffRoleFromToken(decoded, tokenStr);
    if (!staffInfo.isEducationStaff) {
      res.status(403).json({
        error: 'Instructor, Course Manager, or Admin privileges required to upload course video.'
      });
      return;
    }

    const body = req.body as {
      filename?: string;
      mimeType?: string;
      totalBytes?: number;
      courseId?: string;
      accessLevel?: VideoAccessLevel;
      durationSeconds?: number;
      resolutionLabel?: string;
    };

    const rawName = path.basename(String(body.filename || '').trim());
    const ext = path.extname(rawName).toLowerCase();
    const policy = UPLOAD_POLICIES.course_media;
    if (!rawName || !ext || !policy.extensions.has(ext)) {
      res.status(400).json({
        error: `Unsupported media file extension. Allowed: ${Array.from(policy.extensions).join(', ')}`
      });
      return;
    }

    const isVideo = VIDEO_EXTENSIONS.has(ext);
    const maxBytes = isVideo ? MAX_HD_VIDEO_BYTES : 50 * 1024 * 1024;
    const totalBytes = Number(body.totalBytes ?? 0);
    if (!Number.isFinite(totalBytes) || totalBytes <= 0 || totalBytes > maxBytes) {
      res.status(400).json({
        error: `Invalid media file size. Maximum allowed for ${ext} is ${
          isVideo ? '2 GB' : '50 MB'
        }.`
      });
      return;
    }

    const mimeType = String(body.mimeType || '').trim().toLowerCase();
    if (mimeType && mimeType !== 'application/octet-stream' && !policy.mimes.has(mimeType)) {
      res.status(400).json({ error: `Unsupported MIME type: ${mimeType}` });
      return;
    }

    const safeCourseId = String(body.courseId || 'general')
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 80) || 'general';
    const accessLevel: VideoAccessLevel =
      body.accessLevel === 'sample_public' ||
      body.accessLevel === 'staff_only' ||
      body.accessLevel === 'enrolled_only'
        ? body.accessLevel
        : 'enrolled_only';

    cleanupExpiredUploadSessions();
    ensureUploadsDir();

    const sessionId = `ups_${crypto.randomBytes(10).toString('hex')}`;
    const safeMime =
      mimeType && policy.mimes.has(mimeType)
        ? mimeType
        : ext === '.mp4' || ext === '.m4v'
          ? 'video/mp4'
          : ext === '.webm'
            ? 'video/webm'
            : ext === '.mov'
              ? 'video/quicktime'
              : ext === '.vtt'
                ? 'text/vtt'
                : 'application/octet-stream';

    const sessionMeta: UploadSessionRecord = {
      sessionId,
      ownerUid: decoded.uid,
      ownerEmail: decoded.email,
      filename: rawName.replace(/[^a-zA-Z0-9._\- ]+/g, '_').slice(0, 120),
      ext,
      mimeType: safeMime,
      totalBytes,
      courseId: safeCourseId,
      accessLevel,
      ...(Number.isFinite(Number(body.durationSeconds)) && Number(body.durationSeconds) > 0
        ? { durationSeconds: Math.round(Number(body.durationSeconds)) }
        : {}),
      ...(body.resolutionLabel
        ? { resolutionLabel: String(body.resolutionLabel).trim().slice(0, 32) }
        : {}),
      createdAtMs: Date.now()
    };

    const metaPath = path.resolve(UPLOAD_SESSIONS_DIR, `${sessionId}.meta.json`);
    const partPath = path.resolve(UPLOAD_SESSIONS_DIR, `${sessionId}.part`);
    if (
      !metaPath.startsWith(UPLOAD_SESSIONS_DIR + path.sep) ||
      !partPath.startsWith(UPLOAD_SESSIONS_DIR + path.sep)
    ) {
      res.status(400).json({ error: 'Invalid upload session path.' });
      return;
    }
    fs.writeFileSync(metaPath, JSON.stringify(sessionMeta), 'utf8');
    fs.writeFileSync(partPath, Buffer.alloc(0));

    res.status(201).json({
      sessionId,
      chunkSizeBytes: CHUNK_SIZE_BYTES,
      maxBytes
    });
  });

  app.put(
    '/api/media/upload-sessions/:sessionId/chunk',
    express.raw({ type: 'application/octet-stream', limit: '8mb' }),
    async (req, res) => {
      const tokenStr = extractBearerToken(req);
      if (!tokenStr) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      const decoded = await verifyFirebaseIdToken(tokenStr);
      if (!decoded) {
        res.status(401).json({ error: 'Valid account token required.' });
        return;
      }

      const sessionId = String(req.params.sessionId || '').trim();
      if (!/^ups_[a-f0-9]{20}$/.test(sessionId)) {
        res.status(404).json({ error: 'Upload session not found.' });
        return;
      }
      const metaPath = path.resolve(UPLOAD_SESSIONS_DIR, `${sessionId}.meta.json`);
      const partPath = path.resolve(UPLOAD_SESSIONS_DIR, `${sessionId}.part`);
      if (
        !metaPath.startsWith(UPLOAD_SESSIONS_DIR + path.sep) ||
        !partPath.startsWith(UPLOAD_SESSIONS_DIR + path.sep) ||
        !fs.existsSync(metaPath) ||
        !fs.existsSync(partPath)
      ) {
        res.status(404).json({ error: 'Upload session expired or missing.' });
        return;
      }

      const session = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as UploadSessionRecord;
      if (session.ownerUid !== decoded.uid && !decoded.isSuperadmin) {
        res.status(403).json({ error: 'Forbidden.' });
        return;
      }

      const offset = Number(req.query.offset ?? req.headers['x-upload-offset'] ?? -1);
      const chunk = req.body;
      if (
        !Number.isInteger(offset) ||
        offset < 0 ||
        !Buffer.isBuffer(chunk) ||
        chunk.length === 0 ||
        offset + chunk.length > session.totalBytes
      ) {
        res.status(400).json({ error: 'Invalid chunk offset or payload size.' });
        return;
      }

      const fd = fs.openSync(partPath, 'r+');
      try {
        fs.writeSync(fd, chunk, 0, chunk.length, offset);
      } finally {
        fs.closeSync(fd);
      }

      res.json({ ok: true, receivedBytes: offset + chunk.length });
    }
  );

  app.post('/api/media/upload-sessions/:sessionId/complete', async (req, res) => {
    const tokenStr = extractBearerToken(req);
    if (!tokenStr) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const decoded = await verifyFirebaseIdToken(tokenStr);
    if (!decoded) {
      res.status(401).json({ error: 'Valid account token required.' });
      return;
    }

    const sessionId = String(req.params.sessionId || '').trim();
    if (!/^ups_[a-f0-9]{20}$/.test(sessionId)) {
      res.status(404).json({ error: 'Upload session not found.' });
      return;
    }
    const metaPath = path.resolve(UPLOAD_SESSIONS_DIR, `${sessionId}.meta.json`);
    const partPath = path.resolve(UPLOAD_SESSIONS_DIR, `${sessionId}.part`);
    if (
      !metaPath.startsWith(UPLOAD_SESSIONS_DIR + path.sep) ||
      !partPath.startsWith(UPLOAD_SESSIONS_DIR + path.sep) ||
      !fs.existsSync(metaPath) ||
      !fs.existsSync(partPath)
    ) {
      res.status(404).json({ error: 'Upload session expired or missing.' });
      return;
    }

    const session = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as UploadSessionRecord;
    if (session.ownerUid !== decoded.uid && !decoded.isSuperadmin) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }

    const stat = fs.statSync(partPath);
    if (stat.size !== session.totalBytes) {
      res.status(400).json({
        error: `Upload incomplete (${stat.size} / ${session.totalBytes} bytes received).`
      });
      return;
    }

    const headBuf = Buffer.alloc(Math.min(64, stat.size));
    const fd = fs.openSync(partPath, 'r');
    try {
      fs.readSync(fd, headBuf, 0, headBuf.length, 0);
    } finally {
      fs.closeSync(fd);
    }

    if (!verifyBinaryMagicBytes(session.ext, headBuf)) {
      try {
        fs.unlinkSync(partPath);
        fs.unlinkSync(metaPath);
      } catch {
        // Ignore cleanup errors
      }
      res.status(400).json({
        error: 'Uploaded media file signature does not match its declared format.'
      });
      return;
    }

    const fileId = `file_${crypto.randomBytes(10).toString('hex')}`;
    const storedName = `${fileId}${session.ext}`;
    const eff = getEffectiveGatewayConfig();
    let storageProvider: CloudStorageProvider = 'server_stream';
    let s3ObjectKey: string | undefined;

    if (
      eff.cloudStorage.provider === 's3_compatible' &&
      eff.cloudStorage.enabled &&
      eff.cloudStorage.configured
    ) {
      const key = `courses/${session.courseId}/${storedName}`;
      try {
        await uploadFileToS3({
          cfg: eff.cloudStorage,
          objectKey: key,
          filePath: partPath,
          contentType: session.mimeType,
          sizeBytes: stat.size
        });
        storageProvider = 's3_compatible';
        s3ObjectKey = key;
        if (fs.existsSync(partPath)) fs.unlinkSync(partPath);
        if (fs.existsSync(metaPath)) fs.unlinkSync(metaPath);
      } catch (err) {
        const destPath = path.resolve(UPLOADS_DIR, storedName);
        fs.renameSync(partPath, destPath);
        if (fs.existsSync(metaPath)) fs.unlinkSync(metaPath);
        console.warn(
          '[cloud-storage] S3 upload failed, falling back to server stream storage:',
          err instanceof Error ? err.message : err
        );
      }
    } else {
      const destPath = path.resolve(UPLOADS_DIR, storedName);
      fs.renameSync(partPath, destPath);
      if (fs.existsSync(metaPath)) fs.unlinkSync(metaPath);
    }

    const meta: StoredFileMeta = {
      fileId,
      scope: 'course_media',
      ownerUid: session.ownerUid,
      ownerEmail: session.ownerEmail,
      originalName: session.filename,
      storedName,
      mimeType: session.mimeType,
      sizeBytes: stat.size,
      createdAt: new Date().toISOString(),
      courseId: session.courseId,
      accessLevel: session.accessLevel,
      storageProvider,
      ...(s3ObjectKey ? { s3ObjectKey } : {}),
      ...(session.durationSeconds ? { durationSeconds: session.durationSeconds } : {}),
      ...(session.resolutionLabel ? { resolutionLabel: session.resolutionLabel } : {})
    };

    const manifest = readUploadManifest();
    manifest[fileId] = meta;
    writeUploadManifest(manifest);

    const streamUrl = `/api/videos/${fileId}/stream`;
    res.status(201).json({
      file: {
        fileId,
        url: streamUrl,
        streamUrl,
        filename: meta.originalName,
        mimeType: meta.mimeType,
        sizeBytes: meta.sizeBytes,
        scope: 'course_media',
        storageProvider,
        accessLevel: meta.accessLevel,
        courseId: meta.courseId,
        ...(meta.s3ObjectKey ? { storagePath: meta.s3ObjectKey } : {}),
        ...(meta.durationSeconds ? { durationSeconds: meta.durationSeconds } : {}),
        ...(meta.resolutionLabel ? { resolutionLabel: meta.resolutionLabel } : {})
      }
    });
  });

  app.get('/api/media/assets', async (req, res) => {
    const tokenStr = extractBearerToken(req);
    if (!tokenStr) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const decoded = await verifyFirebaseIdToken(tokenStr);
    if (!decoded) {
      res.status(401).json({ error: 'Valid account token required.' });
      return;
    }
    const staffInfo = await resolveStaffRoleFromToken(decoded, tokenStr);
    if (!staffInfo.isEducationStaff) {
      res.status(403).json({ error: 'Education staff privileges required.' });
      return;
    }

    const courseIdFilter = typeof req.query.courseId === 'string' ? req.query.courseId.trim() : '';
    const manifest = readUploadManifest();
    const assets = Object.values(manifest)
      .filter((m) => m.scope === 'course_media')
      .filter((m) => !courseIdFilter || m.courseId === courseIdFilter)
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    res.json({ assets });
  });

  app.patch('/api/media/assets/:fileId', async (req, res) => {
    const tokenStr = extractBearerToken(req);
    if (!tokenStr) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const decoded = await verifyFirebaseIdToken(tokenStr);
    if (!decoded) {
      res.status(401).json({ error: 'Valid account token required.' });
      return;
    }
    const staffInfo = await resolveStaffRoleFromToken(decoded, tokenStr);
    if (!staffInfo.isEducationStaff) {
      res.status(403).json({ error: 'Education staff privileges required.' });
      return;
    }

    const fileId = String(req.params.fileId || '').trim();
    const manifest = readUploadManifest();
    const meta = manifest[fileId];
    if (!meta) {
      res.status(404).json({ error: 'Media asset not found.' });
      return;
    }
    const body = req.body as { accessLevel?: VideoAccessLevel; courseId?: string };
    if (
      body.accessLevel === 'enrolled_only' ||
      body.accessLevel === 'sample_public' ||
      body.accessLevel === 'staff_only'
    ) {
      meta.accessLevel = body.accessLevel;
    }
    if (typeof body.courseId === 'string' && body.courseId.trim()) {
      meta.courseId = body.courseId.trim().slice(0, 80);
    }
    manifest[fileId] = meta;
    writeUploadManifest(manifest);
    res.json({ ok: true, asset: meta });
  });

  // =========================================================================
  // Enrollment-Gated Stream Tickets & HTTP 206 Byte-Range Streaming Engine
  // =========================================================================

  async function checkVideoStreamAccess(
    meta: StoredFileMeta,
    req: Request,
    allowTicket: boolean
  ): Promise<{ allowed: true } | { allowed: false; status: number; error: string }> {
    const accessLevel: VideoAccessLevel = meta.accessLevel || 'sample_public';
    if (accessLevel === 'sample_public') {
      return { allowed: true };
    }

    if (allowTicket) {
      const stParam = typeof req.query.st === 'string' ? req.query.st : '';
      if (stParam && verifyStreamSignature(meta.fileId, stParam)) {
        return { allowed: true };
      }
    }

    const tokenStr = extractBearerToken(req);
    if (!tokenStr) {
      return {
        allowed: false,
        status: 401,
        error: 'Sign in required to stream this protected lecture video.'
      };
    }
    const decoded = await verifyFirebaseIdToken(tokenStr);
    if (!decoded) {
      return {
        allowed: false,
        status: 401,
        error: 'Your session expired. Sign in again to stream.'
      };
    }

    const staffInfo = await resolveStaffRoleFromToken(decoded, tokenStr);
    if (staffInfo.isEducationStaff) {
      return { allowed: true };
    }

    if (accessLevel === 'staff_only') {
      return {
        allowed: false,
        status: 403,
        error: 'Staff privileges are required to view this video.'
      };
    }

    const courseId = (meta.courseId || '').trim();
    if (!courseId || courseId === 'general') {
      return {
        allowed: false,
        status: 403,
        error: 'Active enrollment is required to stream this lecture.'
      };
    }

    try {
      const enrUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        FIREBASE_PROJECT_ID
      )}/databases/${encodeURIComponent(
        FIRESTORE_DB_ID
      )}/documents/enrollments/${encodeURIComponent(`${decoded.uid}_${courseId}`)}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      try {
        const enrRes = await fetch(enrUrl, {
          headers: { Authorization: `Bearer ${tokenStr}` },
          signal: controller.signal
        });
        if (enrRes.ok) {
          const enrDoc = decodeFirestoreDoc(
            (await enrRes.json()) as { fields?: Record<string, FirestoreRestValue> }
          );
          if (enrDoc.status === 'active') {
            return { allowed: true };
          }
        }
      } finally {
        clearTimeout(timer);
      }
    } catch {
      // Fall through to free-course check
    }

    const courseDoc = await fetchPublicFirestoreDoc('courses', courseId);
    if (
      courseDoc &&
      courseDoc.status === 'active' &&
      (courseDoc.isFree === true || Number(courseDoc.priceRwf ?? -1) === 0)
    ) {
      return { allowed: true };
    }

    return {
      allowed: false,
      status: 403,
      error: 'Enroll in this course to stream full HD lectures.'
    };
  }

  app.post('/api/videos/:fileId/stream-token', async (req, res) => {
    const fileId = String(req.params.fileId || '').trim();
    if (!/^file_[a-f0-9]{20}$/.test(fileId)) {
      res.status(404).json({ error: 'Video asset not found.' });
      return;
    }
    const manifest = readUploadManifest();
    const meta = manifest[fileId];
    if (!meta) {
      res.status(404).json({ error: 'Video asset not found.' });
      return;
    }

    const gate = await checkVideoStreamAccess(meta, req, false);
    if (gate.allowed === false) {
      res.status(gate.status).json({ error: gate.error });
      return;
    }

    const expMs = Date.now() + 2 * 60 * 60 * 1000;
    const sig = createStreamSignature(fileId, expMs);
    res.json({
      streamUrl: `/api/videos/${fileId}/stream?st=${expMs}.${sig}`,
      expiresAt: new Date(expMs).toISOString(),
      storageProvider: meta.storageProvider || 'server_stream'
    });
  });

  async function handleVideoStreamRequest(req: Request, res: Response) {
    const fileId = String(req.params.fileId || '').trim();
    if (!/^file_[a-f0-9]{20}$/.test(fileId)) {
      res.status(404).json({ error: 'Video asset not found.' });
      return;
    }
    const manifest = readUploadManifest();
    const meta = manifest[fileId];
    if (!meta) {
      res.status(404).json({ error: 'Video asset not found.' });
      return;
    }

    const gate = await checkVideoStreamAccess(meta, req, true);
    if (gate.allowed === false) {
      res.status(gate.status).json({ error: gate.error });
      return;
    }

    const accessLevel: VideoAccessLevel = meta.accessLevel || 'sample_public';
    res.setHeader(
      'Cache-Control',
      accessLevel === 'sample_public' ? 'public, max-age=3600' : 'private, no-store'
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Accept-Ranges', 'bytes');

    if (meta.storageProvider === 's3_compatible' && meta.s3ObjectKey) {
      const eff = getEffectiveGatewayConfig();
      if (eff.cloudStorage.s3Bucket && eff.cloudStorage.s3AccessKeyId && eff.cloudStorage.s3SecretAccessKey) {
        try {
          const signedUrl = createS3PresignedGetUrl(
            eff.cloudStorage,
            meta.s3ObjectKey,
            eff.cloudStorage.signedUrlTtlSeconds,
            meta.originalName
          );
          res.redirect(302, signedUrl);
          return;
        } catch {
          res.status(500).json({ error: 'Unable to sign cloud storage stream URL.' });
          return;
        }
      }
    }

    const safeName = path.basename(meta.storedName);
    const resolvedPath = path.resolve(UPLOADS_DIR, safeName);
    if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolvedPath)) {
      res.status(404).json({ error: 'Stored media file missing on server.' });
      return;
    }

    const stat = fs.statSync(resolvedPath);
    const fileSize = stat.size;
    const safeDispositionName = meta.originalName.replace(/"/g, '');
    res.setHeader('Content-Disposition', `inline; filename="${safeDispositionName}"`);
    res.setHeader('Content-Type', meta.mimeType || 'video/mp4');

    const rangeHeader = req.headers.range;
    if (typeof rangeHeader === 'string' && rangeHeader.startsWith('bytes=')) {
      const rawRange = rangeHeader.replace(/^bytes=/, '').split(',')[0].trim();
      const dashIdx = rawRange.indexOf('-');
      if (dashIdx === -1) {
        res.setHeader('Content-Range', `bytes */${fileSize}`);
        res.status(416).end();
        return;
      }
      const startPart = rawRange.slice(0, dashIdx).trim();
      const endPart = rawRange.slice(dashIdx + 1).trim();

      let start: number;
      let end: number;
      if (startPart === '' && endPart !== '') {
        const suffixLen = Number(endPart);
        if (!Number.isInteger(suffixLen) || suffixLen <= 0) {
          res.setHeader('Content-Range', `bytes */${fileSize}`);
          res.status(416).end();
          return;
        }
        start = Math.max(0, fileSize - suffixLen);
        end = fileSize - 1;
      } else {
        start = Number(startPart);
        const STREAM_WINDOW = 4 * 1024 * 1024;
        end = endPart !== '' ? Number(endPart) : Math.min(fileSize - 1, start + STREAM_WINDOW - 1);
      }

      if (
        !Number.isInteger(start) ||
        !Number.isInteger(end) ||
        start < 0 ||
        end < start ||
        start >= fileSize
      ) {
        res.setHeader('Content-Range', `bytes */${fileSize}`);
        res.status(416).end();
        return;
      }
      end = Math.min(end, fileSize - 1);
      const chunkLength = end - start + 1;

      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
      res.setHeader('Content-Length', String(chunkLength));
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      const stream = fs.createReadStream(resolvedPath, { start, end });
      stream.on('error', () => {
        if (!res.headersSent) res.status(500).end();
        else res.destroy();
      });
      stream.pipe(res);
      return;
    }

    res.status(200);
    res.setHeader('Content-Length', String(fileSize));
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    const stream = fs.createReadStream(resolvedPath);
    stream.on('error', () => {
      if (!res.headersSent) res.status(500).end();
      else res.destroy();
    });
    stream.pipe(res);
  }

  app.head('/api/videos/:fileId/stream', (req, res) => {
    void handleVideoStreamRequest(req, res);
  });
  app.get('/api/videos/:fileId/stream', (req, res) => {
    void handleVideoStreamRequest(req, res);
  });

  app.post('/api/files/:fileId/download-token', async (req, res) => {
    const fileId = String(req.params.fileId || '').trim();
    if (!/^file_[a-f0-9]{20}$/.test(fileId)) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }
    const manifest = readUploadManifest();
    const meta = manifest[fileId];
    if (!meta) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }

    if (meta.scope === 'submission') {
      const tokenStr = extractBearerToken(req);
      if (!tokenStr) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      const decoded = await verifyFirebaseIdToken(tokenStr);
      if (!decoded) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      if (decoded.uid !== meta.ownerUid) {
        const staffInfo = await resolveStaffRoleFromToken(decoded, tokenStr);
        if (!staffInfo.isStaff) {
          res.status(403).json({ error: 'You do not have permission to access this submission file.' });
          return;
        }
      }
    }

    const expMs = Date.now() + 120_000;
    const sig = createDownloadSignature(fileId, expMs);
    res.json({
      downloadUrl: `/api/files/${fileId}?dl=${expMs}.${sig}`
    });
  });

  app.get('/api/files/:fileId', async (req, res) => {
    const fileId = String(req.params.fileId || '').trim();
    if (!/^file_[a-f0-9]{20}$/.test(fileId)) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }
    const manifest = readUploadManifest();
    const meta = manifest[fileId];
    if (!meta) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }

    if (meta.scope === 'submission') {
      const dlParam = typeof req.query.dl === 'string' ? req.query.dl : '';
      const hasValidTicket = dlParam ? verifyDownloadSignature(fileId, dlParam) : false;
      if (!hasValidTicket) {
        const tokenStr = extractBearerToken(req);
        if (!tokenStr) {
          res.status(401).json({ error: 'Authentication required to download learner submissions.' });
          return;
        }
        const decoded = await verifyFirebaseIdToken(tokenStr);
        if (!decoded) {
          res.status(401).json({ error: 'Authentication required.' });
          return;
        }
        if (decoded.uid !== meta.ownerUid) {
          const staffInfo = await resolveStaffRoleFromToken(decoded, tokenStr);
          if (!staffInfo.isStaff) {
            res.status(403).json({ error: 'Forbidden: submission belongs to another learner.' });
            return;
          }
        }
      }
      res.setHeader('Cache-Control', 'private, no-store');
    } else {
      res.setHeader('Cache-Control', 'public, max-age=3600');
    }

    const filePath = path.resolve(UPLOADS_DIR, path.basename(meta.storedName));
    if (!filePath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Stored file missing on disk.' });
      return;
    }

    const isInlineMedia =
      meta.mimeType.startsWith('image/') ||
      meta.mimeType.startsWith('video/') ||
      meta.mimeType.startsWith('audio/') ||
      meta.mimeType === 'application/pdf';
    res.setHeader('Content-Type', meta.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Disposition',
      `${isInlineMedia ? 'inline' : 'attachment'}; filename="${meta.originalName.replace(/"/g, '')}"`
    );
    res.sendFile(filePath);
  });

  app.delete('/api/files/:fileId', async (req, res) => {
    const tokenStr = extractBearerToken(req);
    if (!tokenStr) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const decoded = await verifyFirebaseIdToken(tokenStr);
    if (!decoded) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const fileId = String(req.params.fileId || '').trim();
    const manifest = readUploadManifest();
    const meta = manifest[fileId];
    if (!meta) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }
    if (decoded.uid !== meta.ownerUid) {
      const staffInfo = await resolveStaffRoleFromToken(decoded, tokenStr);
      if (!staffInfo.isEducationStaff) {
        res.status(403).json({ error: 'Forbidden.' });
        return;
      }
    }
    if (meta.storageProvider === 's3_compatible' && meta.s3ObjectKey) {
      const eff = getEffectiveGatewayConfig();
      if (eff.cloudStorage.s3Bucket && eff.cloudStorage.s3AccessKeyId && eff.cloudStorage.s3SecretAccessKey) {
        await deleteS3Object(eff.cloudStorage, meta.s3ObjectKey).catch(() => null);
      }
    }
    const filePath = path.resolve(UPLOADS_DIR, path.basename(meta.storedName));
    if (filePath.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    delete manifest[fileId];
    writeUploadManifest(manifest);
    res.json({ deleted: true, fileId });
  });

  // =========================================================================
  // Superadmin-Only Middleware & Governance APIs
  // =========================================================================

  async function requireSuperadmin(req: Request, res: Response, next: NextFunction) {
    const tokenStr = extractBearerToken(req);
    if (!tokenStr) {
      res.status(401).json({ error: 'Superadmin Bearer token required.' });
      return;
    }
    const decoded = await verifyFirebaseIdToken(tokenStr);
    if (!decoded || !decoded.isSuperadmin) {
      res.status(403).json({ error: 'Superadmin privileges required.' });
      return;
    }
    (req as Request & { superadmin?: VerifiedFirebaseToken }).superadmin = decoded;
    next();
  }

  app.get(
    '/api/admin/integrations',
    createRateLimiter('admin_api', 60, 60_000),
    requireSuperadmin,
    (_req, res) => {
      const eff = getEffectiveGatewayConfig();
      res.json(buildMaskedGatewayResponse(eff));
    }
  );

  app.post(
    '/api/admin/integrations',
    createRateLimiter('admin_api', 60, 60_000),
    requireSuperadmin,
    (req, res) => {
      const admin = (req as Request & { superadmin?: VerifiedFirebaseToken }).superadmin;
      const current = readGatewayVault();
      const body = req.body as Partial<{
        momo: Partial<GatewayVaultData['momo']>;
        airtel: Partial<GatewayVaultData['airtel']>;
        email: Partial<GatewayVaultData['email']>;
        sms: Partial<GatewayVaultData['sms']>;
        cloudStorage: Partial<GatewayVaultData['cloudStorage']>;
      }>;

      const pickSecret = (incomingVal: string | undefined, existingVal: string) => {
        if (incomingVal === undefined) return existingVal;
        const trimmed = incomingVal.trim();
        if (trimmed === '__CLEAR__') return '';
        if (!trimmed || trimmed.startsWith('****')) return existingVal;
        return trimmed;
      };

      const nextEndpointRaw =
        body.cloudStorage?.s3Endpoint !== undefined
          ? body.cloudStorage.s3Endpoint.trim().slice(0, 240)
          : current.cloudStorage.s3Endpoint;
      if (nextEndpointRaw) {
        const epCheck = validatePublicHttpsUrl(nextEndpointRaw);
        if (epCheck.ok === false) {
          res.status(400).json({ error: `S3 Endpoint: ${epCheck.error}` });
          return;
        }
      }

      const nextPublicBaseRaw =
        body.cloudStorage?.s3PublicBaseUrl !== undefined
          ? body.cloudStorage.s3PublicBaseUrl.trim().slice(0, 240)
          : current.cloudStorage.s3PublicBaseUrl;
      if (nextPublicBaseRaw) {
        const pubCheck = validatePublicHttpsUrl(nextPublicBaseRaw);
        if (pubCheck.ok === false) {
          res.status(400).json({ error: `Public CDN Base URL: ${pubCheck.error}` });
          return;
        }
      }

      const nextStorageProvider: CloudStorageProvider =
        body.cloudStorage?.provider === 'firebase_storage' ||
        body.cloudStorage?.provider === 's3_compatible' ||
        body.cloudStorage?.provider === 'server_stream'
          ? body.cloudStorage.provider
          : current.cloudStorage.provider;

      const nextVault: GatewayVaultData = {
        momo: {
          enabled: body.momo?.enabled ?? current.momo.enabled,
          environment:
            body.momo?.environment === 'production' ? 'production' : body.momo?.environment === 'sandbox' ? 'sandbox' : current.momo.environment,
          apiUser: pickSecret(body.momo?.apiUser, current.momo.apiUser),
          apiKey: pickSecret(body.momo?.apiKey, current.momo.apiKey),
          subscriptionKey: pickSecret(body.momo?.subscriptionKey, current.momo.subscriptionKey),
          callbackSecret: pickSecret(body.momo?.callbackSecret, current.momo.callbackSecret),
          merchantMsisdn:
            body.momo?.merchantMsisdn !== undefined
              ? body.momo.merchantMsisdn.trim().slice(0, 32)
              : current.momo.merchantMsisdn,
          targetCurrency:
            body.momo?.targetCurrency === 'EUR' || body.momo?.targetCurrency === 'RWF'
              ? body.momo.targetCurrency
              : current.momo.targetCurrency
        },
        airtel: {
          enabled: body.airtel?.enabled ?? current.airtel.enabled,
          environment:
            body.airtel?.environment === 'production'
              ? 'production'
              : body.airtel?.environment === 'sandbox'
                ? 'sandbox'
                : current.airtel.environment,
          clientId: pickSecret(body.airtel?.clientId, current.airtel.clientId),
          clientSecret: pickSecret(body.airtel?.clientSecret, current.airtel.clientSecret),
          callbackSecret: pickSecret(body.airtel?.callbackSecret, current.airtel.callbackSecret)
        },
        email: {
          enabled: body.email?.enabled ?? current.email.enabled,
          provider:
            body.email?.provider === 'smtp' || body.email?.provider === 'resend'
              ? body.email.provider
              : current.email.provider,
          fromEmail:
            body.email?.fromEmail !== undefined
              ? body.email.fromEmail.trim().slice(0, 160)
              : current.email.fromEmail,
          apiKey: pickSecret(body.email?.apiKey, current.email.apiKey),
          smtpHost:
            body.email?.smtpHost !== undefined
              ? body.email.smtpHost.trim().slice(0, 160)
              : current.email.smtpHost,
          smtpPort:
            body.email?.smtpPort !== undefined && Number.isFinite(Number(body.email.smtpPort))
              ? Math.max(1, Math.min(65535, Number(body.email.smtpPort)))
              : current.email.smtpPort,
          smtpUser: pickSecret(body.email?.smtpUser, current.email.smtpUser),
          smtpPass: pickSecret(body.email?.smtpPass, current.email.smtpPass)
        },
        sms: {
          enabled: body.sms?.enabled ?? current.sms.enabled,
          provider:
            body.sms?.provider === 'twilio' ||
            body.sms?.provider === 'custom' ||
            body.sms?.provider === 'africastalking'
              ? body.sms.provider
              : current.sms.provider,
          senderId:
            body.sms?.senderId !== undefined
              ? body.sms.senderId.trim().slice(0, 32)
              : current.sms.senderId,
          username:
            body.sms?.username !== undefined
              ? body.sms.username.trim().slice(0, 80)
              : current.sms.username,
          apiKey: pickSecret(body.sms?.apiKey, current.sms.apiKey)
        },
        cloudStorage: {
          enabled: body.cloudStorage?.enabled ?? current.cloudStorage.enabled,
          provider: nextStorageProvider,
          s3Endpoint: nextEndpointRaw,
          s3Region:
            body.cloudStorage?.s3Region !== undefined
              ? body.cloudStorage.s3Region.trim().slice(0, 64)
              : current.cloudStorage.s3Region,
          s3Bucket:
            body.cloudStorage?.s3Bucket !== undefined
              ? body.cloudStorage.s3Bucket.trim().slice(0, 128)
              : current.cloudStorage.s3Bucket,
          s3AccessKeyId: pickSecret(
            body.cloudStorage?.s3AccessKeyId,
            current.cloudStorage.s3AccessKeyId
          ),
          s3SecretAccessKey: pickSecret(
            body.cloudStorage?.s3SecretAccessKey,
            current.cloudStorage.s3SecretAccessKey
          ),
          s3PublicBaseUrl: nextPublicBaseRaw,
          s3ForcePathStyle:
            body.cloudStorage?.s3ForcePathStyle ?? current.cloudStorage.s3ForcePathStyle,
          signedUrlTtlSeconds:
            body.cloudStorage?.signedUrlTtlSeconds !== undefined &&
            Number.isFinite(Number(body.cloudStorage.signedUrlTtlSeconds))
              ? Math.max(60, Math.min(86400, Number(body.cloudStorage.signedUrlTtlSeconds)))
              : current.cloudStorage.signedUrlTtlSeconds
        },
        updatedAt: new Date().toISOString(),
        updatedBy: admin?.email || admin?.uid || 'superadmin'
      };

      writeGatewayVault(nextVault);
      const eff = getEffectiveGatewayConfig();
      res.json({
        saved: true,
        config: buildMaskedGatewayResponse(eff),
        status: getIntegrationStatus()
      });
    }
  );

  app.post(
    '/api/notifications/dispatch',
    createRateLimiter('notifications_dispatch', 40, 60_000),
    async (req, res) => {
      const tokenStr = extractBearerToken(req);
      if (!tokenStr) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      const decoded = await verifyFirebaseIdToken(tokenStr);
      if (!decoded) {
        res.status(401).json({ error: 'Invalid authentication token.' });
        return;
      }

      const staffInfo = await resolveStaffRoleFromToken(decoded, tokenStr);
      const body = req.body as {
        recipients?: Array<{
          uid?: string;
          email?: string;
          phone?: string;
          name?: string;
          notifyEmail?: boolean;
          notifySms?: boolean;
        }>;
        title?: string;
        message?: string;
        category?: string;
        channels?: { email?: boolean; sms?: boolean };
      };

      const title = String(body.title || '').trim().slice(0, 160);
      const message = String(body.message || '').trim().slice(0, 1000);
      if (!title || !message) {
        res.status(400).json({ error: 'Notification title and message are required.' });
        return;
      }

      const rawRecipients = Array.isArray(body.recipients) ? body.recipients.slice(0, 100) : [];
      if (rawRecipients.length === 0) {
        res.status(400).json({ error: 'At least one recipient is required.' });
        return;
      }

      if (!staffInfo.isStaff) {
        const allSelf = rawRecipients.every(
          (r) =>
            (r.uid && r.uid === decoded.uid) ||
            (!r.uid && r.email && r.email.trim().toLowerCase() === decoded.email)
        );
        if (!allSelf) {
          res.status(403).json({
            error: 'Staff privileges are required to dispatch email or SMS alerts to other users.'
          });
          return;
        }
      }

      const eff = getEffectiveGatewayConfig();
      const wantEmail = body.channels?.email !== false;
      const wantSms = body.channels?.sms !== false;
      const emailReady = eff.email.enabled && eff.email.configured;
      const smsReady = eff.sms.enabled && eff.sms.configured;

      const emailSkippedReason = !wantEmail
        ? 'Email channel deselected.'
        : !eff.email.enabled
          ? 'Email gateway is disabled in Superadmin Settings.'
          : !eff.email.configured
            ? 'Email credentials are not configured yet.'
            : null;
      const smsSkippedReason = !wantSms
        ? 'SMS channel deselected.'
        : !eff.sms.enabled
          ? 'SMS gateway is disabled in Superadmin Settings.'
          : !eff.sms.configured
            ? 'SMS credentials are not configured yet.'
            : null;

      let emailSent = 0;
      let smsSent = 0;
      const errors: string[] = [];
      const seenEmails = new Set<string>();
      const seenPhones = new Set<string>();

      const cleanCategory = String(body.category || 'system').replace(/_/g, ' ');
      const textBody = `${title}\n\n${message}\n\n— AI Education Rwanda (${cleanCategory})`;
      const htmlBody = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 580px; margin: 0 auto; padding: 24px; color: #0D0D0F;">
          <p style="font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #0D7A5F; margin: 0 0 8px;">AI Education Rwanda · ${escapeHtml(cleanCategory)}</p>
          <h2 style="font-size: 20px; line-height: 1.3; margin: 0 0 12px; color: #0D0D0F;">${escapeHtml(title)}</h2>
          <p style="font-size: 15px; line-height: 1.6; color: #3F3F46; white-space: pre-line; margin: 0 0 20px;">${escapeHtml(message)}</p>
          <hr style="border: 0; border-top: 1px solid #E4E4E7; margin: 20px 0;" />
          <p style="font-size: 12px; color: #71717A; margin: 0;">You received this notification based on your AI Education Rwanda course, cohort, or platform activity settings.</p>
        </div>
      `;
      const smsText = `AI Education Rwanda: ${title} - ${message}`.slice(0, 320);

      for (let i = 0; i < rawRecipients.length; i += 8) {
        const chunk = rawRecipients.slice(i, i + 8);
        await Promise.all(
          chunk.map(async (rec) => {
            const targetEmail = (rec.email || '').trim().toLowerCase();
            if (
              wantEmail &&
              emailReady &&
              rec.notifyEmail !== false &&
              targetEmail &&
              targetEmail.includes('@') &&
              !seenEmails.has(targetEmail)
            ) {
              seenEmails.add(targetEmail);
              const eRes = await sendEmailMessage({
                cfg: eff.email,
                to: targetEmail,
                subject: `${title} · AI Education Rwanda`,
                textBody,
                htmlBody
              });
              if (eRes.ok) {
                emailSent += 1;
              } else if (eRes.error && errors.length < 5) {
                errors.push(`Email (${targetEmail}): ${eRes.error}`);
              }
            }

            const rawPhone = (rec.phone || '').trim();
            const normPhone = rawPhone ? normalizeInternationalPhoneForSms(rawPhone) : null;
            if (
              wantSms &&
              smsReady &&
              rec.notifySms !== false &&
              normPhone &&
              !seenPhones.has(normPhone)
            ) {
              seenPhones.add(normPhone);
              const sRes = await sendSmsMessage({
                cfg: eff.sms,
                toPhone: normPhone,
                message: smsText
              });
              if (sRes.ok) {
                smsSent += 1;
              } else if (sRes.error && errors.length < 5) {
                errors.push(`SMS (${normPhone}): ${sRes.error}`);
              }
            }
          })
        );
      }

      res.json({
        ok: true,
        emailActive: emailReady,
        smsActive: smsReady,
        emailSent,
        smsSent,
        emailSkippedReason,
        smsSkippedReason,
        errors
      });
    }
  );

  app.post(
    '/api/admin/integrations/test',
    createRateLimiter('admin_api', 20, 60_000),
    requireSuperadmin,
    async (req, res) => {
      const { target, testRecipient } = req.body as {
        target?: 'momo' | 'airtel' | 'email' | 'sms' | 'cloud_storage';
        testRecipient?: string;
      };
      const eff = getEffectiveGatewayConfig();
      if (target === 'cloud_storage') {
        if (eff.cloudStorage.provider === 's3_compatible') {
          if (!eff.cloudStorage.configured) {
            res.json({
              ok: false,
              message: 'Enter S3 Endpoint, Bucket Name, Access Key ID, and Secret Access Key first.'
            });
            return;
          }
          const check = await headS3Bucket(eff.cloudStorage);
          res.json(check);
          return;
        }
        if (eff.cloudStorage.provider === 'firebase_storage') {
          res.json({
            ok: true,
            message: `Firebase Cloud Storage configured for bucket "${FIREBASE_PROJECT_ID}.firebasestorage.app". Uploads also automatically fall back to HTTP 206 streaming storage if Firebase Storage is not provisioned.`
          });
          return;
        }
        ensureUploadsDir();
        res.json({
          ok: true,
          message: `Built-in Chunked HD Streaming storage active at server directory (up to 2 GB/video, HTTP 206 byte-range seeking enabled).`
        });
        return;
      }

      if (target === 'momo') {
        if (!eff.momo.configured) {
          res.status(400).json({
            ok: false,
            message: 'Enter MTN MoMo API User, API Key, and Subscription Key first.'
          });
          return;
        }
        const tokenCheck = await fetchMomoAccessToken(eff.momo);
        if (tokenCheck.token) {
          res.json({
            ok: true,
            message: `MTN MoMo (${eff.momo.environment}) OAuth token handshake succeeded.`
          });
        } else {
          res.json({
            ok: false,
            message: `MTN MoMo handshake failed: ${tokenCheck.error || 'Unknown error'}`
          });
        }
        return;
      }

      if (target === 'airtel') {
        res.json({
          ok: eff.airtel.configured,
          message: eff.airtel.configured
            ? `Airtel Money (${eff.airtel.environment}) credentials present in encrypted vault.`
            : 'Airtel Money Client ID & Secret not configured yet.'
        });
        return;
      }

      if (target === 'email') {
        if (!eff.email.configured) {
          res.json({
            ok: false,
            message: 'Email provider credentials not configured yet.'
          });
          return;
        }
        if (testRecipient && testRecipient.includes('@')) {
          const sendRes = await sendEmailMessage({
            cfg: eff.email,
            to: testRecipient.trim(),
            subject: 'Test Alert · AI Education Rwanda',
            textBody: 'Your AI Education Rwanda email notification gateway is connected and delivering alerts.',
            htmlBody:
              '<p><strong>AI Education Rwanda:</strong> Your email notification gateway is connected and delivering course/cohort alerts.</p>'
          });
          res.json({
            ok: sendRes.ok,
            message: sendRes.ok
              ? `Live test email delivered to ${testRecipient.trim()} via ${eff.email.provider}.`
              : `Email delivery test failed: ${sendRes.error || 'Unknown error'}`
          });
          return;
        }
        res.json({
          ok: true,
          message: `Email (${eff.email.provider}) configuration saved for ${eff.email.fromEmail}. Enter a test email address to send a live test.`
        });
        return;
      }

      if (target === 'sms') {
        if (!eff.sms.configured) {
          res.json({
            ok: false,
            message: 'SMS gateway API key not configured yet.'
          });
          return;
        }
        if (testRecipient && testRecipient.trim()) {
          const sendRes = await sendSmsMessage({
            cfg: eff.sms,
            toPhone: testRecipient.trim(),
            message: 'AI Education Rwanda: Your SMS notification gateway test succeeded.'
          });
          res.json({
            ok: sendRes.ok,
            message: sendRes.ok
              ? `Live test SMS sent to ${testRecipient.trim()} via ${eff.sms.provider}.`
              : `SMS delivery test failed: ${sendRes.error || 'Unknown error'}`
          });
          return;
        }
        res.json({
          ok: true,
          message: `SMS gateway (${eff.sms.provider}) credentials saved. Enter a phone number to send a live test.`
        });
        return;
      }

      res.status(400).json({ ok: false, message: 'Unknown integration target.' });
    }
  );

  app.get(
    '/api/admin/metrics',
    createRateLimiter('admin_api', 60, 60_000),
    requireSuperadmin,
    (_req, res) => {
      const sorted = [...metricsState.latenciesMs].sort((a, b) => a - b);
      const count = sorted.length;
      const avg = count > 0 ? sorted.reduce((a, b) => a + b, 0) / count : 0;
      const p50 = count > 0 ? sorted[Math.floor(count * 0.5)] : 0;
      const p95 = count > 0 ? sorted[Math.min(count - 1, Math.floor(count * 0.95))] : 0;
      const mem = process.memoryUsage();
      const ledgerRecords = Array.from(paymentById.values());
      const pendingCount = ledgerRecords.filter((p) => p.status === 'pending').length;
      const verifiedCount = ledgerRecords.filter((p) => p.status === 'verified').length;

      let status: 'healthy' | 'watch' | 'upgrade_recommended' = 'healthy';
      let recommendation =
        'Server concurrency, response latency, and error rates are comfortably within Spark/standard capacity.';
      if (metricsState.peakConcurrent >= 80 || p95 > 800 || metricsState.totalErrors5xx >= 15) {
        status = 'upgrade_recommended';
        recommendation =
          'High concurrent traffic or elevated latency detected. Consider upgrading Firebase to Blaze pay-as-you-go if daily Firestore read/write quotas approach 50k reads / 20k writes.';
      } else if (metricsState.peakConcurrent >= 35 || p95 > 350 || metricsState.rateLimited429 >= 20) {
        status = 'watch';
        recommendation =
          'Moderate traffic load observed. Monitor Firestore daily read/write charts in Firebase Console before upgrading to Blaze.';
      }

      res.json({
        timestamp: new Date().toISOString(),
        uptimeSeconds: Math.floor((Date.now() - metricsState.startedAtMs) / 1000),
        concurrency: {
          inFlight: metricsState.inFlight,
          peakConcurrent: metricsState.peakConcurrent,
          targetCapacityLabel: '100–1,000+ concurrent clients (cached + paginated + rate-limited)'
        },
        traffic: {
          totalRequests: metricsState.totalRequests,
          apiRequests: metricsState.apiRequests,
          totalErrors5xx: metricsState.totalErrors5xx,
          rateLimited429: metricsState.rateLimited429,
          activeRateLimitBuckets: rateBuckets.size
        },
        latencyMs: {
          avg: Number(avg.toFixed(1)),
          p50: Number(p50.toFixed(1)),
          p95: Number(p95.toFixed(1)),
          samples: count
        },
        memoryMb: {
          rss: Math.round(mem.rss / 1048576),
          heapUsed: Math.round(mem.heapUsed / 1048576),
          heapTotal: Math.round(mem.heapTotal / 1048576)
        },
        ledger: {
          paymentCount: ledgerRecords.length,
          pendingCount,
          verifiedCount
        },
        firebaseTierAdvisory: {
          currentTier: 'spark_free_or_managed',
          status,
          recommendation,
          upgradeDecisionNote:
            'Upgrade remains strictly under Superadmin control. Multi-tab IndexedDB caching and paginated queries minimize Firestore reads per user.'
        }
      });
    }
  );

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Automated SEO endpoints (available in both development and production)
  app.get('/robots.txt', async (req, res) => {
    try {
      const snapshot = await getPublicSeoSnapshot();
      const baseUrl = resolveRequestOrigin(req);
      const content = buildRobotsTxt({
        baseUrl,
        settings: snapshot.settings
      });
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.type('text/plain; charset=utf-8').send(content);
    } catch {
      const fallback = buildRobotsTxt({ baseUrl: resolveRequestOrigin(req) });
      res.type('text/plain; charset=utf-8').send(fallback);
    }
  });

  app.get('/sitemap.xml', async (req, res) => {
    try {
      const snapshot = await getPublicSeoSnapshot();
      if (snapshot.settings?.sitemapEnabled === false) {
        res.status(404).type('text/plain').send('XML Sitemap is disabled in Platform Settings.');
        return;
      }
      const baseUrl = resolveRequestOrigin(req);
      const xml = buildXmlSitemap({
        baseUrl,
        settings: snapshot.settings,
        courses: snapshot.courses,
        learningPaths: snapshot.learningPaths,
        programmes: snapshot.programmes,
        seoPages: snapshot.seoPages,
        articles: snapshot.articles
      });
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.type('application/xml; charset=utf-8').send(xml);
    } catch {
      const fallbackXml = buildXmlSitemap({ baseUrl: resolveRequestOrigin(req) });
      res.type('application/xml; charset=utf-8').send(fallbackXml);
    }
  });

  app.get('/sitemap-index.xml', async (req, res) => {
    try {
      const snapshot = await getPublicSeoSnapshot();
      if (snapshot.settings?.sitemapEnabled === false) {
        res.status(404).type('text/plain').send('XML Sitemap is disabled in Platform Settings.');
        return;
      }
      const baseUrl = resolveRequestOrigin(req);
      const xml = buildSitemapIndexXml({
        baseUrl,
        settings: snapshot.settings
      });
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.type('application/xml; charset=utf-8').send(xml);
    } catch {
      const fallbackXml = buildSitemapIndexXml({ baseUrl: resolveRequestOrigin(req) });
      res.type('application/xml; charset=utf-8').send(fallbackXml);
    }
  });

  const buildHtmlResponseForRequest = async (
    req: Request,
    res: Response,
    rawHtml: string,
    viteTransform?: (url: string, html: string) => Promise<string>
  ): Promise<boolean> => {
    const cleanPath = ('/' + (req.path || '/').replace(/^\/+|\/+$/g, '')).replace(/\/{2,}/g, '/');
    const origin = resolveRequestOrigin(req);
    const safeOrigin = escapeHtmlAttr(origin);
    const snapshot = await getPublicSeoSnapshot();

    // 1. Dynamic 301/302 URL redirects managed in Admin Control Center
    const activeRedirect = snapshot.redirects.find(
      (r) => r.isActive && r.fromPath.replace(/\/+$/, '') === (cleanPath === '/' ? '/' : cleanPath)
    );
    if (activeRedirect && activeRedirect.toPath && activeRedirect.toPath !== cleanPath) {
      const targetUrl = activeRedirect.toPath.startsWith('http')
        ? activeRedirect.toPath
        : activeRedirect.toPath.startsWith('/')
          ? activeRedirect.toPath
          : `/${activeRedirect.toPath}`;
      res.redirect(activeRedirect.statusCode === 302 ? 302 : 301, targetUrl);
      return true;
    }

    const rawSearch = req.originalUrl.includes('?')
      ? req.originalUrl.slice(req.originalUrl.indexOf('?'))
      : '';
    const parsed = parseAppPathname(cleanPath, rawSearch);

    // 2. Clean 301 redirect for legacy ?lang=rw/en URLs without active deep-link parameters
    const hasActionQuery =
      typeof req.query.course === 'string' ||
      typeof req.query.day === 'string' ||
      typeof req.query.verify === 'string' ||
      typeof req.query.ref === 'string' ||
      typeof req.query.event === 'string' ||
      typeof req.query.programme === 'string';
    if (!hasActionQuery && parsed.queryLang && parsed.langPrefix !== parsed.queryLang && parsed.route !== 'not-found') {
      const cleanTarget = localizeRoutePath(parsed.basePath, parsed.queryLang);
      res.redirect(301, cleanTarget);
      return true;
    }

    const langParam: Language = parsed.langPrefix || parsed.queryLang || 'en';
    let resolvedRoute: PageRoute = parsed.route;
    let selectedCourse: Course | null = null;
    let selectedArticle: SeoArticle | null = null;
    let pairedArticle: SeoArticle | null = null;
    let selectedTopic = null;
    let selectedProgramme: ProgrammeRecord | null = null;
    let httpStatus = 200;

    if (resolvedRoute === 'course-detail' && parsed.courseSlug) {
      selectedCourse =
        snapshot.courses.find((c) => c.slug === parsed.courseSlug || c.id === parsed.courseSlug) || null;
      if (!selectedCourse) {
        resolvedRoute = 'not-found';
        httpStatus = 404;
      }
    } else if (resolvedRoute === 'guide-detail' && parsed.guideSlug) {
      selectedArticle =
        snapshot.articles.find(
          (a) => a.slug.toLowerCase() === parsed.guideSlug!.toLowerCase()
        ) || null;
      if (!selectedArticle) {
        resolvedRoute = 'not-found';
        httpStatus = 404;
      } else if (selectedArticle.pairedSlug) {
        pairedArticle =
          snapshot.articles.find(
            (a) => a.slug === selectedArticle!.pairedSlug && a.status === 'published'
          ) || null;
      }
    } else if (resolvedRoute === 'topic-detail' && parsed.topicSlug) {
      selectedTopic = getTopicBySlugOrId(parsed.topicSlug) || null;
      if (!selectedTopic) {
        resolvedRoute = 'not-found';
        httpStatus = 404;
      }
    } else if (resolvedRoute === 'programme-detail' && parsed.programmeSlug) {
      selectedProgramme =
        snapshot.programmes.find(
          (p) => p.slug === parsed.programmeSlug || p.id === parsed.programmeSlug
        ) || null;
      if (!selectedProgramme) {
        resolvedRoute = 'not-found';
        httpStatus = 404;
      }
    } else if (resolvedRoute === 'not-found') {
      httpStatus = 404;
    }

    const effectiveLang: Language = selectedArticle ? selectedArticle.language : langParam;
    const meta = resolveSeoForRoute({
      route: resolvedRoute,
      lang: effectiveLang,
      baseUrl: origin,
      selectedCourse,
      selectedArticle,
      pairedArticle,
      selectedTopic,
      selectedProgramme,
      seoPages: snapshot.seoPages,
      settings: snapshot.settings
    });

    const gscCode = (snapshot.settings?.googleSiteVerification || '').trim();
    const isDefaultOg = meta.ogImage.endsWith(DEFAULT_OG_IMAGE_PATH);

    const headTags = [
      `<title>${escapeHtmlAttr(meta.title)}</title>`,
      `<meta name="description" content="${escapeHtmlAttr(meta.description)}" />`,
      meta.keywords ? `<meta name="keywords" content="${escapeHtmlAttr(meta.keywords)}" />` : '',
      `<meta name="robots" content="${meta.noIndex ? 'noindex, nofollow' : 'index, follow'}" />`,
      gscCode ? `<meta name="google-site-verification" content="${escapeHtmlAttr(gscCode)}" />` : '',
      `<link rel="canonical" href="${escapeHtmlAttr(meta.canonicalUrl)}" />`,
      !meta.noIndex && meta.xDefaultUrl
        ? `<link rel="alternate" hreflang="x-default" href="${escapeHtmlAttr(meta.xDefaultUrl)}" />`
        : '',
      !meta.noIndex && meta.alternateEnUrl
        ? `<link rel="alternate" hreflang="en-RW" href="${escapeHtmlAttr(meta.alternateEnUrl)}" />`
        : '',
      !meta.noIndex && meta.alternateRwUrl
        ? `<link rel="alternate" hreflang="rw-RW" href="${escapeHtmlAttr(meta.alternateRwUrl)}" />`
        : '',
      `<meta property="og:type" content="${meta.ogType}" />`,
      `<meta property="og:site_name" content="${escapeHtmlAttr(snapshot.settings?.platformName || 'AI Education Rwanda')}" />`,
      `<meta property="og:locale" content="${effectiveLang === 'rw' ? 'rw_RW' : 'en_RW'}" />`,
      `<meta property="og:title" content="${escapeHtmlAttr(meta.ogTitle)}" />`,
      `<meta property="og:description" content="${escapeHtmlAttr(meta.ogDescription)}" />`,
      `<meta property="og:image" content="${escapeHtmlAttr(meta.ogImage)}" />`,
      isDefaultOg ? `<meta property="og:image:width" content="1344" />` : '',
      isDefaultOg ? `<meta property="og:image:height" content="756" />` : '',
      `<meta property="og:url" content="${escapeHtmlAttr(meta.canonicalUrl)}" />`,
      `<meta name="twitter:card" content="summary_large_image" />`,
      `<meta name="twitter:title" content="${escapeHtmlAttr(meta.ogTitle)}" />`,
      `<meta name="twitter:description" content="${escapeHtmlAttr(meta.ogDescription)}" />`,
      `<meta name="twitter:image" content="${escapeHtmlAttr(meta.ogImage)}" />`,
      `<script type="application/ld+json">${JSON.stringify(meta.jsonLd)}</script>`
    ]
      .filter(Boolean)
      .join('\n    ');

    const noscriptHtml =
      resolvedRoute === 'admin' || resolvedRoute === 'dashboard'
        ? ''
        : buildSsrFallbackHtml(meta, effectiveLang);

    let html = rawHtml
      .replace(/<html lang="[^"]*"/, `<html lang="${effectiveLang}"`)
      .replace(/<title>[\s\S]*?<\/title>/i, '')
      .replace(
        /<meta\s+name="(?:description|keywords|robots|google-site-verification|twitter:[^"]+)"[\s\S]*?\/>/gi,
        ''
      )
      .replace(
        /<meta\s+property="og:(?:type|site_name|title|description|image|image:width|image:height|url|locale)"[\s\S]*?\/>/gi,
        ''
      )
      .replace(/<link\s+rel="(?:canonical|alternate)"[\s\S]*?\/>/gi, '')
      .replace(/<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/gi, '')
      .replace('</head>', `    ${headTags}\n  </head>`)
      .replace(
        /href="\/assets\/aistudio\/image_b14937d6\.png"/g,
        `href="${safeOrigin}/assets/aistudio/image_b14937d6.png"`
      );

    if (noscriptHtml) {
      html = html.replace('<div id="root"></div>', `<div id="root">${noscriptHtml}</div>`);
    }

    if (viteTransform) {
      html = await viteTransform(req.originalUrl, html);
    }

    res.setHeader('Cache-Control', 'no-cache');
    res.status(httpStatus).type('html').send(html);
    return true;
  };

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    let viteInstance: {
      middlewares: RequestHandler;
      transformIndexHtml: (url: string, html: string) => Promise<string>;
    } | null = null;
    const viteReadyPromise = import('vite')
      .then(async ({ createServer: createViteServer }) => {
        const vite = await createViteServer({
          server: {
            middlewareMode: { server: httpServer },
            ...(process.env.DISABLE_HMR === 'true' ? { hmr: false, ws: false } : {})
          },
          appType: 'spa'
        });
        viteInstance = {
          middlewares: vite.middlewares as unknown as RequestHandler,
          transformIndexHtml: vite.transformIndexHtml.bind(vite)
        };
        return vite;
      })
      .catch((err) => {
        console.error('Failed to initialize Vite dev server:', err);
        process.exit(1);
      });

    app.use(async (req, res, next) => {
      try {
        if (!viteInstance) {
          await viteReadyPromise;
        }
        const accept = req.headers.accept || '*/*';
        const wantsHtmlOrAny = accept.includes('text/html') || accept.includes('*/*');
        const isPageNavigation =
          req.method === 'GET' &&
          wantsHtmlOrAny &&
          !req.path.startsWith('/api/') &&
          !req.path.startsWith('/assets/') &&
          !req.path.startsWith('/src/') &&
          !req.path.startsWith('/@') &&
          !req.path.startsWith('/__') &&
          !req.path.startsWith('/node_modules/') &&
          !req.path.startsWith('/favicon') &&
          !/\.[a-z0-9]{1,8}$/i.test(req.path);

        if (isPageNavigation && viteInstance) {
          const devIndexFile = path.resolve(__dirname, 'index.html');
          if (fs.existsSync(devIndexFile)) {
            const rawHtml = fs.readFileSync(devIndexFile, 'utf8');
            const handled = await buildHtmlResponseForRequest(
              req,
              res,
              rawHtml,
              viteInstance.transformIndexHtml
            );
            if (handled) return;
          }
        }

        if (viteInstance) {
          viteInstance.middlewares(req, res, next);
          return;
        }
        next();
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distPath = path.resolve(__dirname, 'dist');

    app.use(
      '/assets',
      express.static(path.join(distPath, 'assets'), {
        maxAge: '1y',
        immutable: true
      })
    );
    app.use(
      express.static(distPath, {
        index: false,
        maxAge: '10m'
      })
    );
    app.get('*', async (req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        try {
          const rawHtml = fs.readFileSync(indexFile, 'utf8');
          await buildHtmlResponseForRequest(req, res, rawHtml);
        } catch {
          res.sendFile(indexFile);
        }
      } else {
        res.status(404).send('Application build not found.');
      }
    });
  }

  httpServer.listen(PORT, HOST, () => {
    console.log(`AI Education Rwanda server running at http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
