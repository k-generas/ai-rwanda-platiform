import React, { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Lock, Play } from 'lucide-react';
import { auth } from '../firebase';
import type { Language, VideoAccessLevel } from '../types';
import {
  extractStreamFileId,
  formatVideoDuration,
  requestSignedVideoStreamUrl
} from '../lib/uploads';

interface VideoStreamPlayerProps {
  url: string;
  title?: string;
  posterUrl?: string;
  captionsUrl?: string;
  resolutionLabel?: string;
  durationSeconds?: number;
  accessLevel?: VideoAccessLevel;
  lang?: Language;
  compact?: boolean;
}

function getEmbedUrl(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtube.com') && u.searchParams.get('v')) {
      return `https://www.youtube.com/embed/${u.searchParams.get('v')}`;
    }
    if (u.hostname.includes('youtube.com') && u.pathname.startsWith('/embed/')) {
      return url;
    }
    if (u.hostname === 'youtu.be') {
      const id = u.pathname.replace('/', '');
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
    if (u.hostname.includes('vimeo.com')) {
      const id = u.pathname.split('/').filter(Boolean).pop();
      return id ? `https://player.vimeo.com/video/${id}` : null;
    }
    return null;
  } catch {
    return null;
  }
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2] as const;

export function VideoStreamPlayer({
  url,
  title,
  posterUrl,
  captionsUrl,
  resolutionLabel,
  durationSeconds,
  accessLevel,
  lang = 'en',
  compact = false
}: VideoStreamPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(() => auth.currentUser);
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [accessError, setAccessError] = useState<{ status: number; message: string } | null>(null);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [mediaLoadError, setMediaLoadError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setCurrentUser(u);
    });
    return () => unsub();
  }, []);

  const embedUrl = getEmbedUrl(url);
  const streamFileId = !embedUrl ? extractStreamFileId(url) : null;

  useEffect(() => {
    setMediaLoadError(null);
    if (embedUrl) {
      setResolvedUrl(null);
      setAccessError(null);
      setLoading(false);
      return;
    }

    if (!streamFileId) {
      setResolvedUrl(url);
      setAccessError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setAccessError(null);

    requestSignedVideoStreamUrl(url, currentUser)
      .then((result) => {
        if (cancelled) return;
        if (result.ok) {
          setResolvedUrl(result.streamUrl);
          setAccessError(null);
        } else {
          setResolvedUrl(null);
          setAccessError({ status: result.status, message: result.error });
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setResolvedUrl(null);
        setAccessError({
          status: 500,
          message: err instanceof Error ? err.message : 'Unable to authorize video stream.'
        });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [url, embedUrl, streamFileId, currentUser]);

  const handleSpeedChange = (nextRate: number) => {
    setPlaybackRate(nextRate);
    if (videoRef.current) {
      videoRef.current.playbackRate = nextRate;
    }
  };

  if (embedUrl) {
    return (
      <div className="space-y-2">
        <div className="aspect-video w-full rounded-xl overflow-hidden bg-[#14191F] border border-black/[0.08]">
          <iframe
            src={embedUrl}
            title={title || 'Lecture video'}
            className="w-full h-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div
        className={`w-full rounded-xl border border-black/[0.08] bg-[#14191F] text-white/75 flex flex-col items-center justify-center gap-2 ${
          compact ? 'py-10' : 'aspect-video'
        }`}
      >
        <Play className="w-6 h-6 text-[#34D399]" />
        <p className="text-sm">
          {lang === 'en' ? 'Preparing HD stream...' : 'Gutegura amashusho ya HD...'}
        </p>
      </div>
    );
  }

  if (accessError) {
    return (
      <div
        className={`w-full rounded-xl border border-black/[0.08] bg-[#F4F7FA] px-6 text-center flex flex-col items-center justify-center gap-2 ${
          compact ? 'py-10' : 'py-14'
        }`}
      >
        <div className="w-10 h-10 rounded-full bg-white border border-black/[0.08] flex items-center justify-center text-[#14191F]">
          <Lock className="w-4 h-4" />
        </div>
        <p className="text-[15px] font-semibold text-[#14191F]">
          {accessError.status === 401
            ? lang === 'en'
              ? 'Sign in to watch this HD lecture'
              : 'Injira kugira ngo urebe iri somo'
            : lang === 'en'
              ? 'Protected Course Lecture'
              : 'Isomo ririnzwe ry’abanyeshuri'}
        </p>
        <p className="text-sm text-[#5D5D66] max-w-md">{accessError.message}</p>
      </div>
    );
  }

  if (!resolvedUrl) {
    return null;
  }

  const formattedDuration = formatVideoDuration(durationSeconds);

  return (
    <div className="space-y-2.5">
      <div className="rounded-xl overflow-hidden bg-black border border-black/[0.08]">
        <video
          ref={videoRef}
          key={resolvedUrl}
          src={resolvedUrl}
          poster={posterUrl || undefined}
          controls
          playsInline
          preload="metadata"
          controlsList={accessLevel === 'sample_public' ? undefined : 'nodownload'}
          onLoadedMetadata={() => {
            if (videoRef.current && videoRef.current.playbackRate !== playbackRate) {
              videoRef.current.playbackRate = playbackRate;
            }
          }}
          onError={() => {
            setMediaLoadError(
              lang === 'en'
                ? 'Stream playback interrupted or unsupported codec in this browser.'
                : 'Amashusho ntabwo yabashije gucurangwa muri iyi browser.'
            );
          }}
          className={`w-full bg-black ${compact ? 'max-h-[260px]' : 'max-h-[480px] aspect-video'}`}
        >
          {captionsUrl && (
            <track
              kind="subtitles"
              src={captionsUrl}
              srcLang={lang}
              label={lang === 'en' ? 'English / Captions' : 'Ikinyarwanda / Captions'}
              default
            />
          )}
        </video>
      </div>

      {mediaLoadError && <p className="text-sm text-[#B45309]">{mediaLoadError}</p>}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5D5D66]">
        <div className="flex flex-wrap items-center gap-3 font-mono">
          {resolutionLabel && <span>{resolutionLabel}</span>}
          {formattedDuration && <span>{formattedDuration}</span>}
          {accessLevel === 'enrolled_only' && (
            <span className="text-[#007A38]">
              {lang === 'en' ? 'Enrolled HD Stream' : 'Rirafunguwe ku banyeshuri'}
            </span>
          )}
          {accessLevel === 'sample_public' && (
            <span>{lang === 'en' ? 'Public Preview' : 'Isomo ry’icyitegererezo'}</span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <span className="mr-1">{lang === 'en' ? 'Speed:' : 'Umuvuduko:'}</span>
          {SPEED_OPTIONS.map((rate) => (
            <button
              key={rate}
              type="button"
              onClick={() => handleSpeedChange(rate)}
              className={`px-2 py-0.5 rounded border text-xs font-mono transition-colors ${
                playbackRate === rate
                  ? 'bg-[#14191F] text-white border-[#14191F]'
                  : 'bg-white text-[#5D5D66] border-black/10 hover:text-[#14191F]'
              }`}
            >
              {rate}x
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
