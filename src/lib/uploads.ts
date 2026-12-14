import type { User } from 'firebase/auth';
import { getDownloadURL, ref as storageRef, uploadBytesResumable } from 'firebase/storage';
import { storage } from '../firebase';
import type { CloudStorageProvider, IntegrationStatusResponse, VideoAccessLevel } from '../types';

export type UploadScope = 'submission' | 'course_media' | 'resource';

export interface UploadRule {
  maxBytes: number;
  maxLabel: string;
  allowedExtensions: string[];
  allowedMimePrefixesOrExact: string[];
  acceptAttr: string;
}

export const HD_VIDEO_MAX_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB

export const HD_VIDEO_RULES: UploadRule = {
  maxBytes: HD_VIDEO_MAX_BYTES,
  maxLabel: '2 GB',
  allowedExtensions: ['.mp4', '.webm', '.mov', '.m4v'],
  allowedMimePrefixesOrExact: [
    'video/mp4',
    'video/webm',
    'video/quicktime',
    'video/x-m4v'
  ],
  acceptAttr: 'video/mp4,video/webm,video/quicktime,video/x-m4v,.mp4,.webm,.mov,.m4v'
};

export const UPLOAD_RULES: Record<UploadScope, UploadRule> = {
  submission: {
    maxBytes: 10 * 1024 * 1024,
    maxLabel: '10 MB',
    allowedExtensions: ['.pdf', '.txt', '.md', '.json', '.zip', '.docx', '.png', '.jpg', '.jpeg', '.webp'],
    allowedMimePrefixesOrExact: [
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
    ],
    acceptAttr: '.pdf,.txt,.md,.json,.zip,.docx,.png,.jpg,.jpeg,.webp'
  },
  course_media: {
    maxBytes: 25 * 1024 * 1024,
    maxLabel: '25 MB',
    allowedExtensions: [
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
    ],
    allowedMimePrefixesOrExact: [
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
      'text/vtt',
      'text/plain'
    ],
    acceptAttr:
      'image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime,video/x-m4v,audio/mpeg,audio/wav,audio/ogg,audio/mp4,text/vtt,.mp3,.mp4,.webm,.mov,.m4v,.m4a,.vtt'
  },
  resource: {
    maxBytes: 10 * 1024 * 1024,
    maxLabel: '10 MB',
    allowedExtensions: ['.pdf', '.md', '.txt', '.csv', '.json', '.zip', '.docx'],
    allowedMimePrefixesOrExact: [
      'application/pdf',
      'text/markdown',
      'text/plain',
      'text/csv',
      'application/json',
      'application/zip',
      'application/x-zip-compressed',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ],
    acceptAttr: '.pdf,.md,.txt,.csv,.json,.zip,.docx'
  }
};

export function validateFileClient(file: File, scope: UploadScope): string | null {
  const rule = UPLOAD_RULES[scope];
  if (!file || file.size <= 0) {
    return 'Selected file is empty.';
  }
  if (file.size > rule.maxBytes) {
    return `File exceeds the ${rule.maxLabel} limit for this upload type.`;
  }
  const lowerName = file.name.toLowerCase();
  const hasValidExt = rule.allowedExtensions.some((ext) => lowerName.endsWith(ext));
  if (!hasValidExt) {
    return `Unsupported file extension. Allowed: ${rule.allowedExtensions.join(', ')}`;
  }
  if (file.type) {
    const normalizedMime = file.type.toLowerCase();
    const okMime = rule.allowedMimePrefixesOrExact.includes(normalizedMime);
    // Allow generic octet-stream for .md/.docx/.zip if extension matched
    if (!okMime && normalizedMime !== 'application/octet-stream') {
      return `Unsupported file type (${file.type}).`;
    }
  }
  return null;
}

export function validateHdVideoClient(file: File): string | null {
  if (!file || file.size <= 0) {
    return 'Selected video file is empty.';
  }
  if (file.size > HD_VIDEO_RULES.maxBytes) {
    return `Video exceeds the ${HD_VIDEO_RULES.maxLabel} limit.`;
  }
  const lowerName = file.name.toLowerCase();
  const hasValidExt = HD_VIDEO_RULES.allowedExtensions.some((ext) => lowerName.endsWith(ext));
  if (!hasValidExt) {
    return `Unsupported video extension. Allowed: ${HD_VIDEO_RULES.allowedExtensions.join(', ')}`;
  }
  if (file.type) {
    const normalizedMime = file.type.toLowerCase();
    const okMime = HD_VIDEO_RULES.allowedMimePrefixesOrExact.includes(normalizedMime);
    if (!okMime && normalizedMime !== 'application/octet-stream') {
      return `Unsupported video MIME type (${file.type}).`;
    }
  }
  return null;
}

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val >= 10 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}

export function formatVideoDuration(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return '';
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export interface VideoMetadataProbe {
  durationSeconds?: number;
  resolutionLabel?: string;
}

export async function probeVideoMetadata(file: File): Promise<VideoMetadataProbe> {
  if (typeof document === 'undefined' || typeof URL === 'undefined') {
    return {};
  }
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    let settled = false;
    const finish = (meta: VideoMetadataProbe) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(objectUrl);
      resolve(meta);
    };
    const timer = window.setTimeout(() => finish({}), 5000);
    video.preload = 'metadata';
    video.muted = true;
    video.onloadedmetadata = () => {
      const durationSeconds =
        Number.isFinite(video.duration) && video.duration > 0
          ? Math.round(video.duration)
          : undefined;
      const height = video.videoHeight || 0;
      const resolutionLabel =
        height >= 2160
          ? '4K UHD'
          : height >= 1440
            ? '1440p QHD'
            : height >= 1080
              ? '1080p HD'
              : height >= 720
                ? '720p HD'
                : height > 0
                  ? `${height}p`
                  : undefined;
      finish({ durationSeconds, resolutionLabel });
    };
    video.onerror = () => finish({});
    video.src = objectUrl;
  });
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...sub);
  }
  return btoa(binary);
}

export interface UploadedFileResult {
  fileId: string;
  url: string;
  streamUrl?: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  scope: UploadScope;
  storageProvider?: CloudStorageProvider;
  accessLevel?: VideoAccessLevel;
  courseId?: string;
  storagePath?: string;
  durationSeconds?: number;
  resolutionLabel?: string;
}

export async function uploadPlatformFile(
  file: File,
  scope: UploadScope,
  user: User | null
): Promise<UploadedFileResult> {
  if (!user) {
    throw new Error('Sign in required to upload files.');
  }
  const validationErr = validateFileClient(file, scope);
  if (validationErr) {
    throw new Error(validationErr);
  }

  const token = await user.getIdToken();
  const buffer = await file.arrayBuffer();
  const dataBase64 = arrayBufferToBase64(buffer);

  const res = await fetch('/api/uploads', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({
      scope,
      filename: file.name,
      mimeType: file.type || 'application/octet-stream',
      dataBase64
    })
  });

  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    file?: UploadedFileResult;
  };
  if (!res.ok || !data.file) {
    throw new Error(data.error || `Upload failed (${res.status})`);
  }
  return data.file;
}

export interface CourseVideoUploadOptions {
  courseId: string;
  accessLevel: VideoAccessLevel;
  preferredProvider?: CloudStorageProvider;
  onProgress?: (percent: number, uploadedBytes: number, totalBytes: number) => void;
  signal?: AbortSignal;
}

async function resolveActiveCloudStorageProvider(): Promise<CloudStorageProvider> {
  try {
    const res = await fetch('/api/integrations/status');
    if (res.ok) {
      const json = (await res.json()) as IntegrationStatusResponse;
      if (json.cloudStorageProvider) {
        return json.cloudStorageProvider;
      }
    }
  } catch {
    // Default to built-in server range streaming
  }
  return 'server_stream';
}

async function uploadCourseVideoToFirebaseStorage(
  file: File,
  options: CourseVideoUploadOptions,
  metaProbe: VideoMetadataProbe
): Promise<UploadedFileResult> {
  if (!storage) {
    throw new Error('Firebase Storage is not initialized.');
  }
  const safeCourseId = (options.courseId || 'general').replace(/[^a-zA-Z0-9_-]/g, '') || 'general';
  const pathTier = options.accessLevel === 'sample_public' ? 'public' : 'protected';
  const randomSuffix = Math.random().toString(36).slice(2, 10);
  const safeFilename = file.name.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 100);
  const storagePath = `lectures/${safeCourseId}/${pathTier}/${Date.now()}_${randomSuffix}_${safeFilename}`;
  const objectRef = storageRef(storage, storagePath);

  return new Promise<UploadedFileResult>((resolve, reject) => {
    const task = uploadBytesResumable(objectRef, file, {
      contentType: file.type || 'video/mp4',
      customMetadata: {
        courseId: safeCourseId,
        accessLevel: options.accessLevel
      }
    });

    const onAbort = () => {
      task.cancel();
    };
    if (options.signal) {
      if (options.signal.aborted) {
        task.cancel();
        reject(new Error('Upload cancelled.'));
        return;
      }
      options.signal.addEventListener('abort', onAbort, { once: true });
    }

    task.on(
      'state_changed',
      (snap) => {
        const pct = snap.totalBytes > 0 ? Math.round((snap.bytesTransferred / snap.totalBytes) * 100) : 0;
        options.onProgress?.(pct, snap.bytesTransferred, snap.totalBytes);
      },
      (err) => {
        options.signal?.removeEventListener('abort', onAbort);
        reject(err);
      },
      async () => {
        options.signal?.removeEventListener('abort', onAbort);
        try {
          const downloadUrl = await getDownloadURL(task.snapshot.ref);
          resolve({
            fileId: `fb_${randomSuffix}`,
            url: downloadUrl,
            streamUrl: downloadUrl,
            filename: safeFilename,
            mimeType: file.type || 'video/mp4',
            sizeBytes: file.size,
            scope: 'course_media',
            storageProvider: 'firebase_storage',
            accessLevel: options.accessLevel,
            courseId: safeCourseId,
            storagePath,
            ...(metaProbe.durationSeconds ? { durationSeconds: metaProbe.durationSeconds } : {}),
            ...(metaProbe.resolutionLabel ? { resolutionLabel: metaProbe.resolutionLabel } : {})
          });
        } catch (err) {
          reject(err);
        }
      }
    );
  });
}

async function uploadCourseVideoChunked(
  file: File,
  options: CourseVideoUploadOptions,
  user: User,
  metaProbe: VideoMetadataProbe
): Promise<UploadedFileResult> {
  const token = await user.getIdToken();
  const initRes = await fetch('/api/media/upload-sessions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({
      filename: file.name,
      mimeType: file.type || 'video/mp4',
      totalBytes: file.size,
      courseId: options.courseId || 'general',
      accessLevel: options.accessLevel,
      durationSeconds: metaProbe.durationSeconds,
      resolutionLabel: metaProbe.resolutionLabel
    }),
    signal: options.signal
  });

  const initJson = (await initRes.json().catch(() => ({}))) as {
    error?: string;
    sessionId?: string;
    chunkSizeBytes?: number;
  };
  if (!initRes.ok || !initJson.sessionId) {
    throw new Error(initJson.error || `Failed to initiate upload session (${initRes.status}).`);
  }

  const chunkSize = initJson.chunkSizeBytes || 5 * 1024 * 1024;
  let offset = 0;

  while (offset < file.size) {
    if (options.signal?.aborted) {
      throw new Error('Upload cancelled.');
    }
    const end = Math.min(file.size, offset + chunkSize);
    const slice = file.slice(offset, end);
    const activeToken = await user.getIdToken();
    const putRes = await fetch(
      `/api/media/upload-sessions/${encodeURIComponent(initJson.sessionId)}/chunk?offset=${offset}`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/octet-stream',
          Authorization: `Bearer ${activeToken}`
        },
        body: slice,
        signal: options.signal
      }
    );
    if (!putRes.ok) {
      const errJson = (await putRes.json().catch(() => ({}))) as { error?: string };
      throw new Error(errJson.error || `Chunk upload failed at offset ${offset}.`);
    }
    offset = end;
    const pct = Math.min(99, Math.round((offset / file.size) * 100));
    options.onProgress?.(pct, offset, file.size);
  }

  const finalToken = await user.getIdToken();
  const completeRes = await fetch(
    `/api/media/upload-sessions/${encodeURIComponent(initJson.sessionId)}/complete`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${finalToken}`
      },
      signal: options.signal
    }
  );
  const completeJson = (await completeRes.json().catch(() => ({}))) as {
    error?: string;
    file?: UploadedFileResult;
  };
  if (!completeRes.ok || !completeJson.file) {
    throw new Error(completeJson.error || 'Failed to finalize HD video upload.');
  }
  options.onProgress?.(100, file.size, file.size);
  return completeJson.file;
}

export async function uploadCourseVideo(
  file: File,
  options: CourseVideoUploadOptions,
  user: User | null
): Promise<UploadedFileResult> {
  if (!user) {
    throw new Error('Sign in required to upload HD lecture videos.');
  }
  const validationErr = validateHdVideoClient(file);
  if (validationErr) {
    throw new Error(validationErr);
  }

  const metaProbe = await probeVideoMetadata(file);
  const provider = options.preferredProvider || (await resolveActiveCloudStorageProvider());

  if (provider === 'firebase_storage' && storage) {
    try {
      return await uploadCourseVideoToFirebaseStorage(file, options, metaProbe);
    } catch (err) {
      if (options.signal?.aborted) {
        throw err;
      }
      // Fall back transparently to the server chunked + S3/range stream pipeline if Firebase bucket is not yet provisioned
      console.warn('Firebase Storage upload unavailable, switching to server stream pipeline:', err);
    }
  }

  return uploadCourseVideoChunked(file, options, user, metaProbe);
}

export function extractStreamFileId(url?: string | null): string | null {
  if (!url) return null;
  const videoMatch = url.match(/\/api\/videos\/(file_[a-f0-9]{20})\/stream/);
  if (videoMatch) return videoMatch[1];
  const fileMatch = url.match(/\/api\/files\/(file_[a-f0-9]{20})/);
  if (fileMatch) return fileMatch[1];
  return null;
}

export interface StreamTokenResult {
  ok: true;
  streamUrl: string;
  storageProvider?: CloudStorageProvider;
}

export interface StreamTokenError {
  ok: false;
  status: number;
  error: string;
}

export async function requestSignedVideoStreamUrl(
  rawUrl: string,
  user: User | null
): Promise<StreamTokenResult | StreamTokenError> {
  const fileId = extractStreamFileId(rawUrl);
  if (!fileId) {
    return { ok: true, streamUrl: rawUrl };
  }

  const headers: Record<string, string> = {};
  if (user) {
    try {
      const token = await user.getIdToken();
      headers.Authorization = `Bearer ${token}`;
    } catch {
      // Proceed without token for public sample preview check
    }
  }

  const res = await fetch(`/api/videos/${encodeURIComponent(fileId)}/stream-token`, {
    method: 'POST',
    headers
  });

  const json = (await res.json().catch(() => ({}))) as {
    streamUrl?: string;
    storageProvider?: CloudStorageProvider;
    error?: string;
  };
  if (!res.ok || !json.streamUrl) {
    return {
      ok: false,
      status: res.status,
      error: json.error || 'Video stream access restricted.'
    };
  }
  return {
    ok: true,
    streamUrl: json.streamUrl,
    storageProvider: json.storageProvider
  };
}

export async function deleteUploadedMediaAsset(fileId: string, user: User | null): Promise<void> {
  if (!user) throw new Error('Sign in required.');
  const token = await user.getIdToken();
  const res = await fetch(`/api/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok && res.status !== 404) {
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(json.error || `Failed to remove media file (${res.status}).`);
  }
}

export function isProtectedUploadUrl(url?: string | null): boolean {
  if (!url) return false;
  return url.startsWith('/api/files/') || url.startsWith('/api/videos/');
}

export async function openProtectedFile(url: string, user: User | null): Promise<void> {
  if (!url.startsWith('/api/files/')) {
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return;
  }

  const fileId = url.replace('/api/files/', '').split('?')[0];
  if (!user) {
    throw new Error('Sign in required to download protected submission files.');
  }
  const token = await user.getIdToken();
  const res = await fetch(`/api/files/${encodeURIComponent(fileId)}/download-token`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`
    }
  });
  const json = (await res.json().catch(() => ({}))) as {
    error?: string;
    downloadUrl?: string;
  };
  if (!res.ok || !json.downloadUrl) {
    throw new Error(json.error || 'Could not authorize file download.');
  }

  const link = document.createElement('a');
  link.href = json.downloadUrl;
  link.target = '_blank';
  link.rel = 'noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

