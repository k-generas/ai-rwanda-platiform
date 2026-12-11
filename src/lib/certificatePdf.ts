import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import type { Certificate, Language, PlatformSettings } from '../types';

export interface CertificatePdfDocumentData {
  certificateId: string;
  learnerName: string;
  courseTitle: string;
  finalScore: number;
  status: Certificate['status'];
  orgName: string;
  signatoryName: string;
  signatoryTitle: string;
  issuedBy: string;
  issuedDateLabel: string;
  verifyUrl: string;
}

export function isCertificateDownloadable(cert: Certificate | null | undefined): boolean {
  if (!cert) return false;
  return cert.status === 'valid' && Boolean(cert.id && cert.id.trim());
}

export function buildCertificatePdfFilename(cert: Certificate): string {
  const safeId = (cert.id || 'certificate')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `AI-Education-Rwanda-Certificate-${safeId || 'verified'}.pdf`;
}

export function formatCertificateIssuedDate(
  issuedAt: unknown,
  lang: Language = 'en'
): string {
  let millis: number | null = null;
  if (issuedAt && typeof issuedAt === 'object') {
    if ('toMillis' in issuedAt && typeof (issuedAt as { toMillis?: unknown }).toMillis === 'function') {
      millis = (issuedAt as { toMillis: () => number }).toMillis();
    } else if ('seconds' in issuedAt && typeof (issuedAt as { seconds?: unknown }).seconds === 'number') {
      millis = (issuedAt as { seconds: number }).seconds * 1000;
    }
  } else if (typeof issuedAt === 'string' && issuedAt.trim()) {
    const parsed = Date.parse(issuedAt.trim());
    if (Number.isFinite(parsed)) millis = parsed;
  } else if (issuedAt instanceof Date && Number.isFinite(issuedAt.getTime())) {
    millis = issuedAt.getTime();
  }

  if (millis === null || !Number.isFinite(millis)) {
    return lang === 'rw' ? 'Byemejwe kuri Platform' : 'Official Verified Record';
  }

  try {
    return new Intl.DateTimeFormat(lang === 'rw' ? 'rw-RW' : 'en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: 'Africa/Kigali'
    }).format(new Date(millis));
  } catch {
    return new Date(millis).toISOString().slice(0, 10);
  }
}

export function buildCertificateDocumentData(
  cert: Certificate,
  settings?: PlatformSettings | null,
  origin?: string,
  lang: Language = 'en'
): CertificatePdfDocumentData {
  const safeOrigin = (
    origin ||
    (typeof window !== 'undefined' && window.location?.origin ? window.location.origin : 'https://aieducation.rw')
  ).replace(/\/+$/, '');

  return {
    certificateId: cert.id.trim(),
    learnerName: (cert.learnerName || 'Verified Learner').trim(),
    courseTitle: (cert.courseTitle || '28-Day Practical AI Challenge').trim(),
    finalScore: Number.isFinite(Number(cert.finalScore)) ? Math.round(Number(cert.finalScore)) : 0,
    status: cert.status,
    orgName: (settings?.certificateOrgName || 'AI Education Rwanda').trim(),
    signatoryName: (settings?.certificateSignatoryName || 'Founder & Academic Director').trim(),
    signatoryTitle: (settings?.certificateSignatoryTitle || 'AI Education Rwanda').trim(),
    issuedBy: (cert.issuedBy || 'AI Education Rwanda').trim(),
    issuedDateLabel: formatCertificateIssuedDate(cert.issuedAt, lang),
    verifyUrl: `${safeOrigin}/?verify=${encodeURIComponent(cert.id.trim())}`
  };
}

export async function downloadCertificatePdf(
  cert: Certificate,
  options?: {
    settings?: PlatformSettings | null;
    origin?: string;
    lang?: Language;
  }
): Promise<string> {
  if (!isCertificateDownloadable(cert)) {
    throw new Error('Only active, verified certificates can be downloaded as a PDF.');
  }

  const data = buildCertificateDocumentData(
    cert,
    options?.settings,
    options?.origin,
    options?.lang || 'en'
  );

  const qrDataUrl = await QRCode.toDataURL(data.verifyUrl, {
    width: 240,
    margin: 1,
    color: { dark: '#0D0D0F', light: '#FFFFFF' }
  });

  // A4 Landscape: 297mm x 210mm
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4'
  });

  const pageW = 297;
  const pageH = 210;

  // Soft warm archival paper background
  pdf.setFillColor(250, 250, 252);
  pdf.rect(0, 0, pageW, pageH, 'F');

  // Subtle top emerald accent bar
  pdf.setFillColor(13, 122, 95);
  pdf.rect(10, 10, pageW - 20, 3.2, 'F');

  // Outer charcoal frame & inner emerald hairline frame
  pdf.setDrawColor(13, 13, 15);
  pdf.setLineWidth(0.7);
  pdf.rect(10, 10, pageW - 20, pageH - 20);

  pdf.setDrawColor(13, 122, 95);
  pdf.setLineWidth(0.35);
  pdf.rect(14, 14, pageW - 28, pageH - 28);

  // Corner amber geometric accents
  pdf.setDrawColor(217, 119, 6);
  pdf.setLineWidth(0.9);
  // Top-left
  pdf.line(14, 24, 14, 14);
  pdf.line(14, 14, 24, 14);
  // Top-right
  pdf.line(pageW - 24, 14, pageW - 14, 14);
  pdf.line(pageW - 14, 14, pageW - 14, 24);
  // Bottom-left
  pdf.line(14, pageH - 24, 14, pageH - 14);
  pdf.line(14, pageH - 14, 24, pageH - 14);
  // Bottom-right
  pdf.line(pageW - 24, pageH - 14, pageW - 14, pageH - 14);
  pdf.line(pageW - 14, pageH - 14, pageW - 14, pageH - 24);

  // Geometric Brand Emblem (top left inside frame — updated Rwanda sky blue / green / gold / charcoal mark)
  const logoX = 31;
  const logoY = 32;
  pdf.setDrawColor(0, 154, 222);
  pdf.setLineWidth(1.5);
  pdf.circle(logoX, logoY, 7.2, 'S');
  pdf.setDrawColor(0, 158, 73);
  pdf.setLineWidth(1.5);
  pdf.circle(logoX, logoY, 3.4, 'S');
  pdf.setFillColor(250, 210, 1);
  pdf.rect(logoX - 0.85, logoY - 7.95, 1.7, 4.1, 'F');
  pdf.setFillColor(20, 25, 31);
  pdf.rect(logoX - 0.85, logoY + 3.85, 1.7, 4.1, 'F');

  // Organization Header
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12);
  pdf.setTextColor(13, 122, 95);
  pdf.text(data.orgName.toUpperCase(), 43, 30.5);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9.5);
  pdf.setTextColor(93, 93, 102);
  pdf.text('Kigali, Rwanda · Bilingual Practical AI Education', 43, 36.2);

  // Verified Status Box (top right)
  pdf.setFillColor(236, 253, 245);
  pdf.setDrawColor(13, 122, 95);
  pdf.setLineWidth(0.35);
  pdf.roundedRect(pageW - 78, 24.5, 54, 12, 2, 2, 'FD');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.setTextColor(13, 122, 95);
  pdf.text('VERIFIED CREDENTIAL', pageW - 51, 31.8, { align: 'center' });

  // Certificate Heading
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(26);
  pdf.setTextColor(13, 13, 15);
  pdf.text('Certificate of Practical Completion', pageW / 2, 60, { align: 'center' });

  // Thin emerald divider under title
  pdf.setDrawColor(13, 122, 95);
  pdf.setLineWidth(0.6);
  pdf.line(112, 65.5, pageW - 112, 65.5);

  // "This certifies that"
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(12);
  pdf.setTextColor(93, 93, 102);
  pdf.text('This certifies that', pageW / 2, 79, { align: 'center' });

  // Learner Name (auto-sized if unusually long)
  const nameFontSize =
    data.learnerName.length > 36 ? 20 : data.learnerName.length > 26 ? 24 : 30;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(nameFontSize);
  pdf.setTextColor(13, 13, 15);
  pdf.text(data.learnerName, pageW / 2, 95, {
    align: 'center',
    maxWidth: 230
  });

  // Subtle horizontal rule beneath learner name
  pdf.setDrawColor(212, 212, 216);
  pdf.setLineWidth(0.35);
  pdf.line(58, 102, pageW - 58, 102);

  // Course completion paragraph
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(13);
  pdf.setTextColor(75, 75, 85);
  const statement = `has successfully completed the practical curriculum, assessments, and project requirements for ${data.courseTitle}, achieving a rubric-verified final score of ${data.finalScore}%.`;
  const wrappedStatement = pdf.splitTextToSize(statement, 218);
  pdf.text(wrappedStatement, pageW / 2, 114, { align: 'center', lineHeightFactor: 1.45 });

  // Bottom credential & verification band
  const bandTop = 148;
  pdf.setDrawColor(228, 228, 231);
  pdf.setLineWidth(0.35);
  pdf.line(24, bandTop, pageW - 24, bandTop);

  // Left: Signatory Block
  pdf.setDrawColor(13, 13, 15);
  pdf.setLineWidth(0.45);
  pdf.line(26, 173, 94, 173);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11.5);
  pdf.setTextColor(13, 13, 15);
  pdf.text(data.signatoryName, 26, 179);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9.5);
  pdf.setTextColor(93, 93, 102);
  pdf.text(data.signatoryTitle, 26, 184.5);

  // Center: Credential Metadata
  pdf.setFont('courier', 'bold');
  pdf.setFontSize(9.5);
  pdf.setTextColor(13, 122, 95);
  pdf.text(`CERTIFICATE ID: ${data.certificateId}`, pageW / 2, 162, { align: 'center' });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9.5);
  pdf.setTextColor(75, 75, 85);
  pdf.text(`Final Score: ${data.finalScore}%   ·   Status: VERIFIED VALID`, pageW / 2, 169, {
    align: 'center'
  });
  pdf.text(`Issued: ${data.issuedDateLabel}   ·   Issuer: ${data.issuedBy}`, pageW / 2, 175.5, {
    align: 'center'
  });

  pdf.setFontSize(8.5);
  pdf.setTextColor(113, 113, 122);
  pdf.text(`Verify online: ${data.verifyUrl}`, pageW / 2, 183, {
    align: 'center',
    maxWidth: 118
  });

  // Right: Real QR Code Image + Caption
  const qrSize = 27;
  const qrX = pageW - 26 - qrSize;
  const qrY = 154;
  pdf.setFillColor(255, 255, 255);
  pdf.setDrawColor(212, 212, 216);
  pdf.setLineWidth(0.35);
  pdf.roundedRect(qrX - 1.5, qrY - 1.5, qrSize + 3, qrSize + 3, 1.5, 1.5, 'FD');
  pdf.addImage(qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(93, 93, 102);
  pdf.text('Scan QR to verify', qrX + qrSize / 2, qrY + qrSize + 5.5, { align: 'center' });

  const filename = buildCertificatePdfFilename(cert);
  pdf.save(filename);
  return filename;
}
