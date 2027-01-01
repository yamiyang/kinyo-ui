# Images and video

[简体中文](media.zh.md) · [Try the canvas demos](https://yamiyang.github.io/motmot/?lang=en#/components/media) · [Setup](https://yamiyang.github.io/motmot/?lang=en#/docs/ecosystem)

Start with `<canvas id="photo"></canvas><canvas id="film"></canvas>` and point the URLs at your own files. Dimensions and corner radii use logical pixels. Motmot applies the canvas pixel ratio.

```ts
import { Image as CanvasImage, Video } from 'motmot-ui/layers'

const photo = new CanvasImage({
  canvas: document.querySelector<HTMLCanvasElement>('#photo')!,
  width: 460, height: 200,
})
photo.init({ src: '/peaks.webp', fit: 'contain', radius: 12, alt: 'Morning light', locale: 'en' })

const film = new Video({
  canvas: document.querySelector<HTMLCanvasElement>('#film')!,
  width: 460, height: 200,
})
film.init({
  src: '/river.webm', poster: '/river.webp', radius: 12,
  muted: true, playbackRate: 1, locale: 'en', onError: console.warn,
})
```

## Fitting media

| fit | Result |
| --- | --- |
| `cover` (default) | Preserve aspect ratio, fill the frame and crop around the center |
| `contain` | Show the whole source over the optional `background` |
| `fill` | Stretch to fill both dimensions |
| `none` | Center at natural size and clip overflow |

### Image

Pass a URL or a CanvasImageSource such as a canvas, an image or an ImageBitmap to `src`. Workers with fetch and createImageBitmap can decode URLs too. A successful load calls `onLoad(width, height)`. A failure displays `alt` and calls `onError(error)`. A dynamic canvas supplies a snapshot. Call `photo.view.requestPaint()` to sample it again.

### Video

Click the picture or press Space or Enter to play and pause. Drag the timeline or use the arrow keys to seek. Home and End jump to the start and finish. M toggles mute. Set `controls: false` to disable built-in controls or `showMute: false` to hide just the speaker.

- Call `await film.play()` from a user gesture, `film.pause()` to pause or `film.seek(2.5)` to jump to 2.5 seconds. Read `currentTime`, `duration` and `paused`. Read or set `film.muted`.
- `autoplay` and `loop` default to false. Browsers can block playback, so handle rejections from `play()`. The supported `playbackRate` range is 0.25 to 4. The default `preload` is `metadata` with a poster and `auto` otherwise.
- Subscribe with `onLoadedMetadata(duration, width, height)`, `onPlay`, `onPause`, `onTimeUpdate(seconds, duration)`, `onMutedChange(muted)`, `onEnded` and `onError(error)`.

A detached HTMLVideoElement decodes the video. Motmot paints the picture and controls on the canvas. Video needs a main-thread DOM environment and a codec the browser supports. Playback follows decoded frames when available. Pausing stops the frame loop.

## Updates and cleanup

Call `init` again to change props. Changing the source cancels old listeners. Keeping the source and cross-origin mode stable reuses the resource. For cross-origin media with pixel readback, set `crossOrigin: 'anonymous'` and enable CORS on the asset server. Provide screen reader semantics in the host.

Call `photo.destroy()` and `film.destroy()` when removing standalone canvases. Parents dispose of their children. Callers retain ownership of supplied ImageBitmaps and Blob URLs.
