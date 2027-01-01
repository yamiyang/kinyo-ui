import { component, type LayerSurface } from 'motmot/runtime';
import type { RenderNode } from 'motmot/core';
import { behavior } from './behavior';

import { Brush } from 'motmot/core';
import { brushLabel } from 'motmot-text';
import { Styled, theme } from './theme';

export type MediaFit = 'cover' | 'contain' | 'fill' | 'none';

export interface ImageProps extends Styled {
  /** URLs are loaded by the component. Caller-supplied sources remain caller-owned. */
  src: string | CanvasImageSource;
  fit?: MediaFit;
  radius?: number;
  background?: string;
  /** Text painted in place of an unavailable image. */
  alt?: string;
  crossOrigin?: 'anonymous' | 'use-credentials';
  onLoad?: (width: number, height: number) => void;
  onError?: (error: Error) => void;
}

function dimensions(source: CanvasImageSource): [number, number] {
  if ('naturalWidth' in source) return [source.naturalWidth, source.naturalHeight];
  if ('videoWidth' in source) return [source.videoWidth, source.videoHeight];
  // VideoFrame is part of CanvasImageSource in newer versions of lib.dom.
  if ('displayWidth' in source && 'displayHeight' in source)
    return [Number(source.displayWidth), Number(source.displayHeight)];
  const length = (n: number | SVGAnimatedLength) => (typeof n === 'number' ? n : n.baseVal.value);
  return [length(source.width), length(source.height)];
}

/** Draw into a media component's full surface. The canvas clips excess pixels
 * for cover/none. Brush.image applies DPR and tracks sampled Motmot surfaces. */
export function drawMedia(
  b: Brush,
  source: CanvasImageSource,
  width: number,
  height: number,
  fit: MediaFit = 'cover'
): void {
  const [sw, sh] = dimensions(source);
  if (!(sw > 0 && sh > 0 && width > 0 && height > 0)) return;
  let w = width,
    h = height;
  if (fit !== 'fill') {
    const scale = fit === 'none' ? 1 : (fit === 'contain' ? Math.min : Math.max)(width / sw, height / sh);
    w = sw * scale;
    h = sh * scale;
  }
  b.image(source, [(width - w) / 2, (height - h) / 2, w, h]);
}

interface Resource {
  src: ImageProps['src'];
  crossOrigin?: ImageProps['crossOrigin'];
  image?: CanvasImageSource;
  error?: Error;
  release?: () => void;
}

export const ImageLayer = /* @__PURE__ */ component<ImageProps>(
  'layer',
  (scope) => {
    const ui = behavior(scope.node, {
      current: undefined as Resource | undefined,
      release() {
        const previous = this.current;
        this.current = undefined;
        previous?.release?.();
      },
      resolve() {
        const { src } = this.props;
        const crossOrigin = typeof src === 'string' ? this.props.crossOrigin : undefined;
        if (this.current && this.current.src === src && this.current.crossOrigin === crossOrigin)
          return this.current;

        this.release();
        const resource: Resource = { src, crossOrigin };
        this.current = resource;
        let immediate = true;
        const finish = (image?: CanvasImageSource, cause?: unknown) => {
          if (this.current !== resource || resource.image || resource.error) return;
          const [width, height] = image ? dimensions(image) : [0, 0];
          if (width > 0 && height > 0) resource.image = image;
          else resource.error = cause instanceof Error ? cause : new Error('Image could not be loaded');
          // Keep callbacks out of the painter and suppress obsolete completions,
          // even if the same URL is selected again before this frame commits.
          const notify = () => {
            if (this.disposed || this.current !== resource) return;
            if (resource.error) this.props.onError?.(resource.error);
            else this.props.onLoad?.(width, height);
          };
          if (immediate) queueMicrotask(notify);
          else void scope.invalidate().then(notify, console.error);
        };
        const wait = (media: HTMLImageElement | HTMLVideoElement, owned = false) => {
          const event = 'videoWidth' in media ? 'loadeddata' : 'load';
          const controller = new AbortController();
          const done = (e: Event) => {
            controller.abort();
            resource.release = undefined;
            finish(e.type === event ? media : undefined);
          };
          media.addEventListener(event, done, { signal: controller.signal });
          media.addEventListener('error', done, { signal: controller.signal });
          resource.release = () => {
            controller.abort();
            if (owned) media.removeAttribute('src');
          };
        };

        if (!src || (typeof src === 'string' && !src.trim())) {
          finish();
        } else if (typeof src !== 'string') {
          // A newly constructed HTMLImageElement reports complete even before
          // the caller sets its first URL.
          if ('naturalWidth' in src && (!src.complete || (!src.src && !src.srcset && !src.naturalWidth)))
            wait(src);
          else if ('videoWidth' in src && src.error) finish(undefined, new Error(src.error.message));
          else if ('videoWidth' in src && src.readyState < 2) wait(src);
          else finish(src);
        } else if (typeof document !== 'undefined') {
          const img = document.createElement('img');
          if (crossOrigin) img.crossOrigin = crossOrigin;
          wait(img, true);
          img.src = src;
        } else if (typeof fetch === 'function' && typeof createImageBitmap === 'function') {
          // A worker has no HTMLImageElement. Bitmap decoding is not abortable.
          const controller = new AbortController();
          resource.release = () => controller.abort();
          void fetch(src, {
            signal: controller.signal,
            credentials: crossOrigin === 'use-credentials' ? 'include' : 'same-origin',
          })
            .then((response) => {
              if (!response.ok) throw new Error('Image request failed (' + response.status + ')');
              return response.blob();
            })
            .then((blob) => createImageBitmap(blob))
            .then(
              (bitmap) => {
                if (this.current !== resource) return bitmap.close();
                resource.release = () => bitmap.close();
                finish(bitmap);
              },
              (error) => finish(undefined, error)
            );
        } else {
          finish(undefined, new Error('URL images require a document or fetch and createImageBitmap'));
        }
        immediate = false;
        return resource;
      },
    });
    scope.onCleanup(() => {
      ui.release();
    });
    return (b: Brush) => {
      const { image, error } = ui.resolve();
      const { width: w, height: h } = ui.config;
      if (!w || !h) return;
      const { fit, background, radius = 0 } = ui.props;
      const r = Math.min(radius, w / 2, h / 2);
      const c = r > 0 ? b.ctx : undefined;
      c?.save();
      try {
        if (c) {
          c.beginPath();
          c.roundRect(0, 0, w * ui.PR, h * ui.PR, r * ui.PR);
          c.clip();
        }
        if (image) {
          if (background) b.rect([0, 0, w, h], { fillStyle: background });
          drawMedia(b, image, w, h, fit);
          return;
        }
        const t = theme(ui.props);
        const en = ui.props.locale === 'en';
        const label = error
          ? ui.props.alt ?? (en ? 'Image unavailable' : '图片加载失败')
          : en
          ? 'Loading…'
          : '加载中…';
        b.rect([0, 0, w, h], { fillStyle: background ?? t.soft });
        brushLabel(b, ui.PR, label, [w / 2, h / 2, Math.max(0, w - 12)], {
          textAlign: 'center',
          textBaseline: 'middle',
          fillStyle: t.muted,
          font: t.font,
        });
      } finally {
        c?.restore();
      }
    };
  },
  { width: 240, height: 160 }
);
export type Image = RenderNode<ImageProps>;
export const Image = ImageLayer.surface as LayerSurface<Image>;
