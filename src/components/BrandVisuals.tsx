import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import type { Language } from '../types';

export function BrandLogoMark({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      aria-hidden="true"
    >
      <circle
        cx="50"
        cy="50"
        r="38"
        fill="none"
        stroke="#009ADE"
        strokeWidth="9"
      />
      <circle
        cx="50"
        cy="50"
        r="18"
        fill="none"
        stroke="#009E49"
        strokeWidth="9"
      />
      <rect x="45.5" y="7.5" width="9" height="22" fill="#FAD201" />
      <rect x="45.5" y="70.5" width="9" height="22" fill="#14191F" />
    </svg>
  );
}

/** Subtle concentric rings echoing the AI Education Rwanda logo mark as a trust watermark on dark surfaces. */
export function BrandRingsMotif({
  className = '',
  opacity = 0.32
}: {
  className?: string;
  opacity?: number;
}) {
  return (
    <svg
      viewBox="0 0 600 600"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
      style={{ opacity }}
    >
      <circle cx="300" cy="300" r="268" fill="none" stroke="#009ADE" strokeWidth="2.5" />
      <circle cx="300" cy="300" r="208" fill="none" stroke="#009ADE" strokeWidth="2" strokeOpacity="0.72" />
      <circle cx="300" cy="300" r="148" fill="none" stroke="#009E49" strokeWidth="3" />
      <circle cx="300" cy="300" r="90" fill="none" stroke="#009E49" strokeWidth="2" strokeOpacity="0.8" />
      <rect x="294" y="22" width="12" height="52" rx="3" fill="#FAD201" fillOpacity="0.9" />
      <rect x="294" y="526" width="12" height="52" rx="3" fill="#009ADE" fillOpacity="0.65" />
    </svg>
  );
}

export type LuminousCoverVariant =
  | 'emerald'
  | 'amber'
  | 'teal'
  | 'coral'
  | 'lime'
  | 'banner';

const LUMINOUS_VARIANTS: Record<
  LuminousCoverVariant,
  {
    base: string;
    glowA: string;
    glowB: string;
    glowC: string;
    rings?: boolean;
  }
> = {
  // Primary Rwanda Emerald (#009E49)
  emerald: {
    base: 'bg-gradient-to-br from-[#006B31] via-[#009E49] to-[#2DD4BF]',
    glowA: 'bg-[#FFFFFF]/45',
    glowB: 'bg-[#6EE7B7]/60',
    glowC: 'bg-[#0073A8]/35'
  },
  // Rwanda Sun Gold (#FAD201) warmed into deep amber for legible white overlays
  amber: {
    base: 'bg-gradient-to-br from-[#8A6D00] via-[#C89B00] to-[#FAD201]',
    glowA: 'bg-[#FFFFFF]/40',
    glowB: 'bg-[#FEF08A]/70',
    glowC: 'bg-[#14191F]/30'
  },
  // Rwanda Sky Blue (#009ADE)
  teal: {
    base: 'bg-gradient-to-br from-[#005B87] via-[#009ADE] to-[#38BDF8]',
    glowA: 'bg-[#FFFFFF]/45',
    glowB: 'bg-[#BAE6FD]/65',
    glowC: 'bg-[#007A38]/30'
  },
  // Deep Charcoal Ink + Sky Blue edge (#14191F + #009ADE)
  coral: {
    base: 'bg-gradient-to-br from-[#0D1218] via-[#1B2A38] to-[#0073A8]',
    glowA: 'bg-[#009ADE]/45',
    glowB: 'bg-[#FAD201]/25',
    glowC: 'bg-[#009E49]/35',
    rings: true
  },
  // Sky Blue → Emerald harmonic bridge
  lime: {
    base: 'bg-gradient-to-br from-[#0073A8] via-[#009ADE] to-[#009E49]',
    glowA: 'bg-[#FFFFFF]/35',
    glowB: 'bg-[#6EE7B7]/50',
    glowC: 'bg-[#FAD201]/25'
  },
  // Brand Signature Dark Banner (#0D1218 charcoal anchored by logo blue & green)
  banner: {
    base: 'bg-gradient-to-br from-[#0D1218] via-[#141F2B] to-[#0B3B4F]',
    glowA: 'bg-[#009ADE]/25',
    glowB: 'bg-[#009E49]/22',
    glowC: 'bg-[#FAD201]/12',
    rings: true
  }
};

export function LuminousCover({
  variant = 'emerald',
  scrim = false,
  className = '',
  children
}: {
  variant?: LuminousCoverVariant;
  scrim?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  const palette = LUMINOUS_VARIANTS[variant] || LUMINOUS_VARIANTS.emerald;

  return (
    <div className={`relative overflow-hidden ${palette.base} ${className}`}>
      {palette.rings && (
        <BrandRingsMotif
          className="absolute -right-24 -top-24 w-[460px] h-[460px]"
          opacity={0.22}
        />
      )}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-10 -right-8 w-44 h-44 rounded-full blur-2xl ${palette.glowA}`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -bottom-10 left-1/4 w-48 h-36 rounded-full blur-2xl ${palette.glowB}`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute top-1/3 -left-8 w-40 h-40 rounded-full blur-2xl ${palette.glowC}`}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-white/5 via-transparent to-white/15"
      />
      {scrim && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0D1218]/65 via-[#0D1218]/25 to-transparent"
        />
      )}
      {children ? <div className="relative z-10 h-full flex flex-col justify-between">{children}</div> : null}
    </div>
  );
}

export function CourseArtwork({
  category,
  code
}: {
  category: 'foundations' | 'prompting' | 'automation' | 'agents' | 'industry';
  code: string;
}) {
  if (category === 'foundations') {
    return (
      <div className="relative w-full aspect-[16/10] bg-[#EEF2F6] border-b border-black/[0.06] overflow-hidden flex items-center justify-center">
        <svg viewBox="0 0 400 240" className="w-full h-full" aria-hidden="true">
          <defs>
            <pattern id="grid-f" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#14191F" strokeOpacity="0.06" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="400" height="240" fill="url(#grid-f)" />
          <circle cx="110" cy="120" r="46" fill="#FFFFFF" stroke="#009ADE" strokeOpacity="0.6" strokeWidth="1.5" />
          <circle cx="200" cy="120" r="46" fill="#FFFFFF" stroke="#007A38" strokeWidth="1.75" />
          <circle cx="290" cy="120" r="46" fill="#14191F" />
          <path d="M 156 120 L 154 120" stroke="#14191F" strokeWidth="1.5" />
          <line x1="156" y1="120" x2="154" y2="120" stroke="#14191F" />
          <text x="110" y="124" textAnchor="middle" className="fill-[#0073A8] text-[11px] font-mono">L1–L2</text>
          <text x="200" y="124" textAnchor="middle" className="fill-[#007A38] text-[11px] font-mono">L3–L5</text>
          <text x="290" y="124" textAnchor="middle" className="fill-[#FAD201] text-[11px] font-mono">L6–L7</text>
        </svg>
        <span className="sr-only">{code} visual</span>
      </div>
    );
  }

  if (category === 'prompting') {
    return (
      <div className="relative w-full aspect-[16/10] bg-[#F4F7FA] border-b border-black/[0.06] overflow-hidden flex items-center justify-center">
        <svg viewBox="0 0 400 240" className="w-full h-full" aria-hidden="true">
          <rect x="44" y="42" width="140" height="156" rx="10" fill="#FFFFFF" stroke="#14191F" strokeOpacity="0.14" />
          <line x1="64" y1="74" x2="154" y2="74" stroke="#14191F" strokeOpacity="0.25" strokeWidth="2" />
          <line x1="64" y1="98" x2="164" y2="98" stroke="#14191F" strokeOpacity="0.15" strokeWidth="2" />
          <line x1="64" y1="122" x2="140" y2="122" stroke="#009ADE" strokeWidth="2.5" />
          <line x1="64" y1="146" x2="158" y2="146" stroke="#14191F" strokeOpacity="0.15" strokeWidth="2" />
          <path d="M 196 120 L 228 120" stroke="#007A38" strokeWidth="1.75" strokeDasharray="3 3" />
          <rect x="238" y="64" width="118" height="112" rx="10" fill="#14191F" />
          <line x1="258" y1="96" x2="334" y2="96" stroke="#FFFFFF" strokeOpacity="0.85" strokeWidth="2" />
          <line x1="258" y1="118" x2="320" y2="118" stroke="#FAD201" strokeWidth="2.5" />
          <line x1="258" y1="140" x2="336" y2="140" stroke="#38BDF8" strokeOpacity="0.7" strokeWidth="2" />
        </svg>
      </div>
    );
  }

  if (category === 'automation') {
    return (
      <div className="relative w-full aspect-[16/10] bg-[#F4F7FA] border-b border-black/[0.06] overflow-hidden flex items-center justify-center">
        <svg viewBox="0 0 400 240" className="w-full h-full" aria-hidden="true">
          <rect x="44" y="88" width="84" height="64" rx="8" fill="#FFFFFF" stroke="#009ADE" strokeOpacity="0.6" strokeWidth="1.5" />
          <rect x="158" y="88" width="84" height="64" rx="8" fill="#FFFFFF" stroke="#007A38" strokeWidth="1.5" />
          <rect x="272" y="88" width="84" height="64" rx="8" fill="#14191F" />
          <path d="M 128 120 L 158 120" stroke="#009ADE" strokeWidth="1.5" />
          <path d="M 242 120 L 272 120" stroke="#007A38" strokeWidth="1.5" />
          <text x="86" y="124" textAnchor="middle" className="fill-[#0073A8] text-[10px] font-mono">Form</text>
          <text x="200" y="124" textAnchor="middle" className="fill-[#007A38] text-[10px] font-mono">Sheets</text>
          <text x="314" y="124" textAnchor="middle" className="fill-[#FAD201] text-[10px] font-mono">Email</text>
        </svg>
      </div>
    );
  }

  if (category === 'agents') {
    return (
      <div className="relative w-full aspect-[16/10] bg-[#F4F7FA] border-b border-black/[0.06] overflow-hidden flex items-center justify-center">
        <svg viewBox="0 0 400 240" className="w-full h-full" aria-hidden="true">
          <circle cx="200" cy="120" r="38" fill="#14191F" />
          <circle cx="200" cy="120" r="72" fill="none" stroke="#009ADE" strokeOpacity="0.45" strokeDasharray="4 4" />
          <circle cx="98" cy="74" r="20" fill="#FFFFFF" stroke="#009ADE" strokeOpacity="0.55" />
          <circle cx="302" cy="74" r="20" fill="#FFFFFF" stroke="#14191F" strokeOpacity="0.2" />
          <circle cx="98" cy="166" r="20" fill="#FFFFFF" stroke="#FAD201" strokeWidth="1.5" />
          <circle cx="302" cy="166" r="20" fill="#FFFFFF" stroke="#007A38" strokeWidth="1.5" />
          <line x1="116" y1="84" x2="168" y2="106" stroke="#009ADE" strokeOpacity="0.55" />
          <line x1="284" y1="84" x2="232" y2="106" stroke="#14191F" strokeOpacity="0.25" />
          <line x1="116" y1="156" x2="168" y2="134" stroke="#FAD201" strokeOpacity="0.7" />
          <line x1="284" y1="156" x2="232" y2="134" stroke="#007A38" />
          <text x="200" y="124" textAnchor="middle" className="fill-white text-[10px] font-mono">AGENT</text>
        </svg>
      </div>
    );
  }

  return (
    <div className="relative w-full aspect-[16/10] bg-[#F4F7FA] border-b border-black/[0.06] overflow-hidden flex items-center justify-center">
      <svg viewBox="0 0 400 240" className="w-full h-full" aria-hidden="true">
        <rect x="52" y="52" width="90" height="60" rx="8" fill="#FFFFFF" stroke="#009ADE" strokeOpacity="0.45" />
        <rect x="155" y="52" width="90" height="60" rx="8" fill="#FFFFFF" stroke="#14191F" strokeOpacity="0.16" />
        <rect x="258" y="52" width="90" height="60" rx="8" fill="#FFFFFF" stroke="#007A38" strokeWidth="1.5" />
        <rect x="52" y="128" width="90" height="60" rx="8" fill="#FFFFFF" stroke="#14191F" strokeOpacity="0.16" />
        <rect x="155" y="128" width="90" height="60" rx="8" fill="#14191F" />
        <rect x="258" y="128" width="90" height="60" rx="8" fill="#FFFFFF" stroke="#FAD201" strokeWidth="1.5" />
        <text x="97" y="86" textAnchor="middle" className="fill-[#0073A8] text-[10px] font-mono">Education</text>
        <text x="200" y="86" textAnchor="middle" className="fill-[#14191F] text-[10px] font-mono">Agri</text>
        <text x="303" y="86" textAnchor="middle" className="fill-[#007A38] text-[10px] font-mono">Retail</text>
        <text x="97" y="162" textAnchor="middle" className="fill-[#14191F] text-[10px] font-mono">NGOs</text>
        <text x="200" y="162" textAnchor="middle" className="fill-white text-[10px] font-mono">Service</text>
        <text x="303" y="162" textAnchor="middle" className="fill-[#8A6D00] text-[10px] font-mono">Admin</text>
      </svg>
    </div>
  );
}

export function HeroSystemCanvas({ lang }: { lang: Language }) {
  const steps =
    lang === 'en'
      ? [
          { code: '01', label: 'AI Foundations', detail: 'LLMs, hallucinations & verification' },
          { code: '02', label: 'Prompt Systems', detail: 'Structured roles, constraints & chains' },
          { code: '03', label: 'No-Code Workflows', detail: 'Google Forms -> Sheets -> Email' },
          { code: '04', label: 'AI Automation & Agents', detail: 'Classification + human approval gate' }
        ]
      : [
          { code: '01', label: 'Ibanze kuri AI', detail: 'Imikorere ya AI n’igenzura ry’ukuri' },
          { code: '02', label: 'Amabwiriza ya AI', detail: 'Imiterere isobanutse ikoreshwa kenshi' },
          { code: '03', label: 'Imiyoboro Yikoresha', detail: 'Google Forms -> Sheets -> Email' },
          { code: '04', label: 'AI Agents & Ubugenzuzi', detail: 'Gusesengura no kwemezwa n’umuntu' }
        ];

  return (
    <div className="w-full h-full min-h-[340px] bg-[#F4F7FA] border border-black/[0.08] rounded-2xl p-6 lg:p-8 flex flex-col justify-between">
      <div className="flex items-center justify-between border-b border-black/[0.07] pb-4 mb-6">
        <span className="text-xs font-mono text-[#5D5D66]">
          {lang === 'en' ? '28-Day Practical Progression' : 'Urwego rw’imyigire y’iminsi 28'}
        </span>
        <span className="text-xs font-mono text-[#0073A8] tabular-nums font-semibold">
          {lang === 'en' ? 'Levels 1 -> 7' : 'Ibyiciro 1 -> 7'}
        </span>
      </div>

      <div className="space-y-3">
        {steps.map((step, index) => (
          <div
            key={step.code}
            className={`flex items-center justify-between gap-4 p-4 rounded-xl border transition-colors ${
              index === 3
                ? 'bg-[#0D1218] text-white border-[#0D1218]'
                : 'bg-white text-[#14191F] border-black/[0.07]'
            }`}
          >
            <div className="flex items-center gap-4 min-w-0">
              <span
                className={`text-xs font-mono tabular-nums shrink-0 font-semibold ${
                  index === 3
                    ? 'text-[#FAD201]'
                    : index === 0
                      ? 'text-[#0073A8]'
                      : index === 1
                        ? 'text-[#007A38]'
                        : 'text-[#8A6D00]'
                }`}
              >
                {step.code}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{step.label}</p>
                <p
                  className={`text-xs truncate ${
                    index === 3 ? 'text-white/70' : 'text-[#5D5D66]'
                  }`}
                >
                  {step.detail}
                </p>
              </div>
            </div>
            <span
              className={`text-xs font-mono tabular-nums shrink-0 ${
                index === 3 ? 'text-[#38BDF8]' : 'text-[#5D5D66]'
              }`}
            >
              {`W${index + 1}`}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-6 pt-4 border-t border-black/[0.07] flex items-center justify-between text-xs text-[#5D5D66]">
        <span>{lang === 'en' ? '5 Practical Capstone Projects' : 'Imishinga ngiro 5'}</span>
        <span className="font-mono tabular-nums font-semibold text-[#14191F]">1,000 RWF</span>
      </div>
    </div>
  );
}

export function CertificateQrCode({ value }: { value: string }) {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: 140,
      margin: 1,
      color: { dark: '#14191F', light: '#FFFFFF' }
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        // Ignore QR generation errors
      });
    return () => {
      active = false;
    };
  }, [value]);

  if (!dataUrl) {
    return (
      <div className="w-24 h-24 rounded-lg border border-black/10 bg-[#EEF2F6] flex items-center justify-center text-[10px] font-mono text-[#5D5D66]">
        QR
      </div>
    );
  }

  return (
    <img
      src={dataUrl}
      alt={`Verification QR code for ${value}`}
      referrerPolicy="no-referrer"
      className="w-24 h-24 rounded-lg border border-black/10 bg-white p-1"
    />
  );
}
