import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface CompletionRingProps {
  /** Progress percentage from 0 to 100 */
  value: number;
  /** Outer diameter in pixels */
  size?: number;
  /** Stroke thickness in pixels */
  strokeWidth?: number;
  /** Optional tone aligned to AI Education Rwanda logo colors */
  tone?: 'green' | 'blue' | 'gold' | 'dark';
  /** Show centered percentage text */
  showLabel?: boolean;
  /** Optional custom center text (overrides percentage) */
  centerLabel?: string;
  /** Render track colors for dark surfaces */
  onDark?: boolean;
  /** Optional accessible label */
  ariaLabel?: string;
  className?: string;
}

const TONE_STROKES: Record<NonNullable<CompletionRingProps['tone']>, string> = {
  green: '#007A38',
  blue: '#009ADE',
  gold: '#E0B800',
  dark: '#14191F'
};

export function CompletionRing({
  value,
  size = 56,
  strokeWidth = 5,
  tone = 'green',
  showLabel = true,
  centerLabel,
  onDark = false,
  ariaLabel,
  className = ''
}: CompletionRingProps) {
  const prefersReducedMotion = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const targetOffset = circumference - (clamped / 100) * circumference;

  const isComplete = clamped >= 100;
  const activeStroke =
    isComplete && tone === 'green'
      ? onDark
        ? '#FAD201'
        : '#007A38'
      : onDark && tone === 'green'
        ? '#34D399'
        : TONE_STROKES[tone];

  const trackStroke = onDark ? 'rgba(255,255,255,0.16)' : 'rgba(20,25,31,0.1)';
  const labelText = centerLabel ?? `${clamped}%`;
  const fontSizeClass =
    size >= 72
      ? 'text-[16px]'
      : size >= 52
        ? 'text-[12px]'
        : size >= 38
          ? 'text-[10px]'
          : 'text-[9px]';

  return (
    <div
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={ariaLabel ?? `${clamped}% complete`}
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackStroke}
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={activeStroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={
            prefersReducedMotion
              ? { strokeDashoffset: targetOffset }
              : { strokeDashoffset: circumference }
          }
          animate={{ strokeDashoffset: targetOffset }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: 0.75, ease: [0.22, 1, 0.36, 1] }
          }
        />
      </svg>
      {showLabel && (
        <span
          className={`absolute font-mono font-bold tabular-nums leading-none ${fontSizeClass} ${
            onDark ? 'text-white' : 'text-[#14191F]'
          }`}
        >
          {labelText}
        </span>
      )}
    </div>
  );
}

interface AnimatedCheckmarkProps {
  checked: boolean;
  size?: number;
  onDark?: boolean;
  tone?: 'green' | 'blue' | 'gold';
  className?: string;
}

export function AnimatedCheckmark({
  checked,
  size = 20,
  onDark = false,
  tone = 'green',
  className = ''
}: AnimatedCheckmarkProps) {
  const prefersReducedMotion = useReducedMotion();

  const fillColor =
    tone === 'blue'
      ? '#009ADE'
      : tone === 'gold'
        ? '#FAD201'
        : onDark
          ? '#009E49'
          : '#007A38';

  const strokeColor = tone === 'gold' ? '#14191F' : '#FFFFFF';
  const ringBorder = onDark ? 'rgba(255,255,255,0.28)' : 'rgba(20,25,31,0.2)';

  return (
    <motion.span
      aria-hidden="true"
      className={`inline-flex items-center justify-center shrink-0 rounded-full ${className}`}
      style={{ width: size, height: size }}
      initial={false}
      animate={
        checked
          ? {
              scale: prefersReducedMotion ? 1 : [0.82, 1.12, 1],
              backgroundColor: fillColor
            }
          : {
              scale: 1,
              backgroundColor: 'rgba(0,0,0,0)'
            }
      }
      transition={
        prefersReducedMotion
          ? { duration: 0 }
          : { duration: 0.38, ease: [0.22, 1, 0.36, 1] }
      }
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {!checked && (
          <circle
            cx="12"
            cy="12"
            r="9.5"
            stroke={ringBorder}
            strokeWidth="1.75"
          />
        )}
        {checked && (
          <motion.path
            d="M7 12.5L10.4 15.9L17.2 8.7"
            stroke={strokeColor}
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={prefersReducedMotion ? { pathLength: 1 } : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.34, delay: 0.08, ease: [0.22, 1, 0.36, 1] }
            }
          />
        )}
      </svg>
    </motion.span>
  );
}
