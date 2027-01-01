import { component, type LayerSurface } from 'motmot/runtime';

import { behavior } from './behavior';
import { useInteractive, type Interactive } from './focus';
import { Brush, useRenderNode } from 'motmot/core';
import { drawText } from 'motmot-text';
import { Drag } from './drag';

import { Image, drawMedia, MediaFit } from './image';
import { Styled, theme } from './theme';

export interface VideoProps extends Styled {
  src: string;
  poster?: string;
  crossOrigin?: 'anonymous' | 'use-credentials';
  preload?: 'none' | 'metadata' | 'auto';
  fit?: MediaFit;
  radius?: number;
  background?: string;
  controls?: boolean;
  showMute?: boolean;
  muted?: boolean;
  loop?: boolean;
  autoplay?: boolean;
  /** Playback speed, clamped to 0.25–4. */
  playbackRate?: number;
  onLoadedMetadata?: (duration: number, width: number, height: number) => void;
  onPlay?: () => void;
  onPause?: () => void;
  onEnded?: () => void;
  onTimeUpdate?: (seconds: number, duration: number) => void;
  onMutedChange?: (muted: boolean) => void;
  onError?: (error: Error) => void;
}

const clamp = (n: number, max: number) => Math.min(max, Math.max(0, n));
function clock(seconds: number) {
  return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
}

/** A detached media element decodes frames. The picture and controls share the Motmot surface. */

export const VideoLayer = /* @__PURE__ */ component<VideoProps>(
  'layer',
  (scope) => {
    const base = useInteractive(scope);
    const previousKey = base.key.bind(base);
    const drag: Drag = new Drag(base, (x, y) => ui.onTrack(x, y));
    const ui = behavior(base, {
      media: undefined as HTMLVideoElement | undefined,
      listeners: undefined as AbortController | undefined,
      source: undefined as string | undefined,
      generation: 0,
      origin: undefined as VideoProps['crossOrigin'] | undefined,
      initialMute: undefined as boolean | undefined,
      auto: false,
      started: false,
      failed: false,
      pendingTime: undefined as number | undefined,
      cancelFrame: undefined as (() => void) | undefined,
      drag,
      get interactive() {
        return !this.props.disabled && this.props.controls !== false;
      },
      get paused() {
        return this.media?.paused ?? true;
      },
      get currentTime() {
        return this.pendingTime ?? this.media?.currentTime ?? 0;
      },
      get duration() {
        const seconds = this.media?.duration;
        return seconds && Number.isFinite(seconds) ? seconds : 0;
      },
      get muted() {
        return this.media?.muted ?? false;
      },
      set muted(value: boolean) {
        if (this.media) this.media.muted = value;
      },
      release() {
        this.generation++;
        this.drag.cancel();
        this.stopFrames();
        this.listeners?.abort();
        this.listeners = undefined;
        const video = this.media;
        this.media = undefined;
        if (video) {
          video.pause();
          video.removeAttribute('src');
          video.load();
        }
        this.started = this.failed = this.auto = false;
        this.pendingTime = undefined;
        this.initialMute = undefined;
      },
      async play() {
        const video = this.media;
        if (!video) throw new Error('Video requires a mounted media source');
        try {
          await video.play();
        } catch (error) {
          // pause(), load() and source changes may interrupt a pending play().
          if (this.media === video && !video.error && (error as Error).name !== 'AbortError')
            this.props.onError?.(error as Error);
          throw error;
        }
      },
      pause() {
        this.media?.pause();
        this.stopFrames();
      },
      seek(seconds: number) {
        const video = this.media;
        if (!video || !Number.isFinite(seconds)) return;
        if (!video.readyState) {
          this.pendingTime = Math.max(0, seconds);
          if (video.preload === 'none') video.preload = 'metadata';
          return;
        }
        this.pendingTime = undefined;
        this.started = true;
        video.currentTime = clamp(seconds, this.duration || Infinity);
        this.invalidate();
      },
      stopFrames() {
        this.cancelFrame?.();
        this.cancelFrame = undefined;
      },
      nextFrame(video: HTMLVideoElement) {
        if (this.cancelFrame || video.paused || video.ended || this.media !== video) return;
        const decoded = typeof video.requestVideoFrameCallback === 'function';
        const time = decoded ? 0 : video.currentTime;
        const next = () => {
          if (this.media !== video || this.cancelFrame !== cancel) return;
          this.cancelFrame = undefined;
          if (video.paused || video.ended) return;
          if (decoded || video.currentTime !== time) this.invalidate();
          this.nextFrame(video);
        };
        const id = decoded ? video.requestVideoFrameCallback(next) : requestAnimationFrame(next);
        const cancel = decoded ? () => video.cancelVideoFrameCallback(id) : () => cancelAnimationFrame(id);
        this.cancelFrame = cancel;
      },
      listen(video: HTMLVideoElement) {
        const { signal } = (this.listeners = new AbortController());
        const on = (name: keyof HTMLMediaElementEventMap, fn: () => void) =>
          video.addEventListener(name, fn, { signal });
        on('loadedmetadata', () => {
          if (this.pendingTime !== undefined) this.seek(this.pendingTime);
          this.invalidate();
          this.props.onLoadedMetadata?.(this.duration, video.videoWidth, video.videoHeight);
        });
        on('loadeddata', () => this.invalidate());
        on('durationchange', () => this.invalidate());
        on('seeked', () => this.invalidate());
        on('volumechange', () => {
          this.invalidate();
          this.props.onMutedChange?.(video.muted);
        });
        on('timeupdate', () => this.props.onTimeUpdate?.(video.currentTime, this.duration));
        on('play', () => {
          this.invalidate();
          this.props.onPlay?.();
        });
        on('playing', () => {
          this.started = true;
          this.invalidate();
          this.nextFrame(video);
        });
        on('waiting', () => this.stopFrames());
        on('pause', () => {
          this.stopFrames();
          this.invalidate();
          this.props.onPause?.();
        });
        on('ended', () => {
          this.stopFrames();
          this.invalidate();
          this.props.onEnded?.();
        });
        on('error', () => {
          this.failed = true;
          this.stopFrames();
          this.invalidate();
          this.props.onError?.(new Error(video.error?.message || 'Could not load video'));
        });
      },
      sync() {
        const {
          src,
          crossOrigin,
          muted = false,
          loop = false,
          autoplay = false,
          preload,
          poster,
        } = this.props;
        if (!this.generation || src !== this.source || crossOrigin !== this.origin) {
          this.release();
          this.source = src;
          this.origin = crossOrigin;
          if (!src?.trim() || typeof document === 'undefined') {
            const generation = this.generation;
            this.failed = true;
            queueMicrotask(() => {
              if (this.generation === generation)
                this.props.onError?.(
                  new Error(src?.trim() ? 'Video requires a DOM decoder' : 'Missing video source')
                );
            });
            return;
          }
          const video = (this.media = document.createElement('video'));
          video.playsInline = true;
          video.preload = preload ?? (poster ? 'metadata' : 'auto');
          if (crossOrigin) video.crossOrigin = crossOrigin;
          video.defaultMuted = video.muted = muted;
          this.listen(video);
        }
        const video = this.media;
        if (!video) return;
        const loading = preload ?? (poster ? 'metadata' : 'auto');
        if (video.preload !== loading && this.pendingTime === undefined) video.preload = loading;
        if (this.initialMute !== muted) video.muted = this.initialMute = muted;
        if (video.loop !== loop) video.loop = loop;
        const requested = this.props.playbackRate ?? 1;
        const rate = Number.isFinite(requested) ? Math.min(4, Math.max(0.25, requested)) : 1;
        if (video.defaultPlaybackRate !== rate) video.defaultPlaybackRate = rate;
        if (video.playbackRate !== rate) video.playbackRate = rate;
        if (!video.hasAttribute('src')) video.src = src;
        if (autoplay && !this.auto) void this.play().catch(() => {});
        this.auto = autoplay;
      },
      layout() {
        const { width: w, height: h } = this.config;
        const speaker = this.props.showMute !== false && w >= 146;
        const time = w >= 230 && this.duration < 6000;
        const end = w - (speaker ? 43 : 16) - (time ? 94 : 0);
        return { speaker, time, start: 43, end, y: h - 21 };
      },
      onTrack(x: number, y: number) {
        const bar = this.layout();
        return (
          this.interactive &&
          this.config.height >= 40 &&
          this.duration > 0 &&
          bar.end > bar.start &&
          Math.abs(y - bar.y) <= 18 &&
          x >= bar.start - 6 &&
          x <= bar.end + 6
        );
      },
      press(x: number, y: number) {
        if (this.onTrack(x, y)) this.drag.start(x, y);
      },
      activate(x: number, y: number) {
        if (!this.interactive || this.failed) return;
        const bar = this.layout();
        if (this.drag.active || this.onTrack(x, y)) {
          if (bar.end > bar.start) this.seek((this.duration * (x - bar.start)) / (bar.end - bar.start));
        } else if (bar.speaker && x >= this.config.width - 36 && Math.abs(y - bar.y) <= 20) {
          this.muted = !this.muted;
        } else this.toggle();
      },
      toggle() {
        if (this.paused) void this.play().catch(() => {});
        else this.pause();
      },
      key(e: KeyboardEvent) {
        if (!this.interactive || e.metaKey || e.ctrlKey || e.altKey) return;
        switch (e.key) {
          case ' ':
          case 'Enter':
            if (!e.repeat) this.toggle();
            break;
          case 'm':
          case 'M':
            if (!e.repeat) this.muted = !this.muted;
            break;
          case 'ArrowRight':
          case 'ArrowLeft':
            this.seek(
              this.currentTime + (e.key === 'ArrowRight' ? 1 : -1) * Math.min(5, this.duration / 10)
            );
            break;
          case 'Home':
            this.seek(0);
            break;
          case 'End':
            this.seek(this.duration);
            break;
          default:
            return previousKey(e);
        }
        e.preventDefault();
      },
      paintControls(c: CanvasRenderingContext2D, w: number, h: number) {
        const { start, end, y, speaker, time } = this.layout();
        const shade = c.createLinearGradient(0, Math.max(0, h - 62), 0, h);
        shade.addColorStop(0, 'rgba(3,12,24,0)');
        shade.addColorStop(1, 'rgba(3,12,24,.84)');
        c.fillStyle = shade;
        c.fillRect(0, Math.max(0, h - 62), w, 62);
        c.fillStyle = c.strokeStyle = '#fff';
        if (this.paused) {
          c.beginPath();
          c.moveTo(16, y - 7);
          c.lineTo(28, y);
          c.lineTo(16, y + 7);
          c.fill();
        } else {
          c.fillRect(16, y - 6, 4, 12);
          c.fillRect(23, y - 6, 4, 12);
        }
        if (end > start) {
          const x = start + (end - start) * clamp(this.currentTime / (this.duration || 1), 1);
          c.beginPath();
          c.roundRect(start, y - 1.5, end - start, 3, 1.5);
          c.fillStyle = 'rgba(255,255,255,.4)';
          c.fill();
          c.fillStyle = '#fff';
          c.fillRect(start, y - 1.5, x - start, 3);
          c.beginPath();
          c.arc(x, y, this.drag.active ? 6 : this.hovered ? 5 : 4, 0, Math.PI * 2);
          c.fill();
        }
        if (time) {
          c.textAlign = 'center';
          c.font = '500 12px ui-monospace,monospace';
          // Some decoders report an integral duration a fraction of a frame short.
          drawText(c, clock(this.currentTime + 0.001) + ' / ' + clock(this.duration + 0.001), end + 47, y);
        }
        if (speaker) {
          c.translate(w - 21, y);
          c.fill(new Path2D('M-8 -3H-5L0 -7V7L-5 3H-8Z'));
          c.lineWidth = 1.6;
          c.lineCap = 'round';
          c.stroke(new Path2D(this.muted ? 'M4 -3L10 3M4 3L10 -3' : 'M4 -3Q7 0 4 3M7 -6Q13 0 7 6'));
          c.translate(21 - w, -y);
        }
      },
    });
    scope.onMount(() => {
      ui.drag.mount();
    });
    scope.onCleanup(() => {
      ui.drag.destroy();
      ui.release();
    });
    return (b: Brush) => {
      ui.sync();
      const { width: w, height: h } = ui.config;
      if (!w || !h) return;
      const {
        fit = 'cover',
        radius = 0,
        background = '#141820',
        controls = true,
        poster,
        crossOrigin,
      } = ui.props;
      const video = ui.media;
      const c = b.ctx;
      c.save();
      try {
        if (radius > 0) {
          c.beginPath();
          c.roundRect(0, 0, w * ui.PR, h * ui.PR, radius * ui.PR);
          c.clip();
        }
        b.rect([0, 0, w, h], { fillStyle: background });
        if (poster && !ui.started && !ui.failed) {
          useRenderNode(Image, { width: w, height: h, key: 'poster' })({
            src: poster,
            fit,
            crossOrigin,
            background,
            locale: ui.props.locale,
            theme: ui.props.theme,
            alt: '',
          }).paste();
        } else if (video && video.readyState >= 2 && !ui.failed) {
          drawMedia(b, video, w, h, fit);
        }
        c.scale(ui.PR, ui.PR);
        c.textBaseline = 'middle';
        if (ui.failed) {
          c.fillStyle = '#fff';
          c.textAlign = 'center';
          c.font = '500 13px system-ui,sans-serif';
          drawText(
            c,
            ui.props.locale === 'en' ? 'Video unavailable' : '视频加载失败',
            w / 2,
            h / 2,
            w - 12
          );
        } else if (controls && w >= 42 && h >= 40) ui.paintControls(c, w, h);
        if (controls && ui.focused && w > 4 && h > 4) {
          c.lineWidth = 2;
          c.strokeStyle = theme(ui.props).accent;
          c.beginPath();
          c.roundRect(1, 1, w - 2, h - 2, Math.max(0, radius - 1));
          c.stroke();
        }
      } finally {
        c.restore();
      }
    };
  },
  { focusable: true, width: 320, height: 180 }
);
export type Video = Interactive<VideoProps> & {
  readonly paused: boolean;
  readonly currentTime: number;
  readonly duration: number;
  muted: boolean;
  play(): Promise<void>;
  pause(): void;
  seek(seconds: number): void;
};
export const Video = VideoLayer.surface as LayerSurface<Video>;
