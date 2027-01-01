# 图片和视频

[English](media.md) · [在画布上试用](https://yamiyang.github.io/motmot/?lang=zh#/components/media) · [安装](https://yamiyang.github.io/motmot/?lang=zh#/docs/ecosystem)

页面中准备两个画布 `<canvas id="photo"></canvas><canvas id="film"></canvas>`。将下方路径指向自己的图片和短片。宽高与圆角都使用逻辑像素，组件会按画布的像素比绘制。

```ts
import { Image as CanvasImage, Video } from 'motmot-ui/layers'

const photo = new CanvasImage({
  canvas: document.querySelector<HTMLCanvasElement>('#photo')!,
  width: 460, height: 200,
})
photo.init({ src: '/peaks.webp', fit: 'contain', radius: 12, alt: '山间晨光' })

const film = new Video({
  canvas: document.querySelector<HTMLCanvasElement>('#film')!,
  width: 460, height: 200,
})
film.init({
  src: '/river.webm', poster: '/river.webp', radius: 12,
  muted: true, playbackRate: 1, onError: console.warn,
})
```

## 画面适配

| fit | 效果 |
| --- | --- |
| `cover`（默认） | 保持比例，铺满画框，居中裁去超出的部分 |
| `contain` | 保持比例，显示完整画面，空白处显示 `background` |
| `fill` | 拉伸到画框大小 |
| `none` | 居中显示原尺寸，裁去溢出部分 |

### Image

`src` 可以是 URL 或可供 Canvas 绘制的对象，例如已有画布、图片或 ImageBitmap。URL 在主线程由浏览器加载，在支持 fetch 和 createImageBitmap 的 Worker 内也可以解码。加载成功触发 `onLoad(width, height)`，失败时显示 `alt` 并调用 `onError(error)`。动态画布作为图片源时只采样当前画面，源内容变化后可以调用 `photo.view.requestPaint()`。

### Video

点击画面或按空格、回车播放与暂停，拖动时间轴或按左右键定位。Home 和 End 跳到开头和结尾，M 切换静音。`controls: false` 关闭内置交互，`showMute: false` 只隐藏静音按钮。

- 在用户手势中调用 `await film.play()`。用 `film.pause()` 暂停，用 `film.seek(2.5)` 定位到第 2.5 秒。可读取 `currentTime`、`duration`、`paused`，也可以设置 `film.muted`。
- `autoplay` 和 `loop` 默认关闭。浏览器可能拒绝自动播放，程序调用方应处理 `play()` 返回的 Promise。`playbackRate` 范围为 0.25 至 4。带封面时 `preload` 默认取 `metadata`，否则取 `auto`。
- 通过 `onLoadedMetadata(duration, width, height)`、`onPlay`、`onPause`、`onTimeUpdate(seconds, duration)`、`onMutedChange(muted)`、`onEnded` 和 `onError(error)` 订阅事件。

视频使用独立的 HTMLVideoElement 解码，不插入页面。画面与控件都由 Motmot 绘制。视频需要主线程 DOM 环境和浏览器支持的编码。播放时优先跟随解码帧，暂停后停止帧循环。

## 换源与卸载

同一个组件可再次调用 `init` 更新参数。换源会取消旧监听，保持相同的源与跨域设置可以复用已加载的资源。访问跨域素材并读取画布像素时，需设置 `crossOrigin: 'anonymous'` 并由资源服务器允许跨域访问。宿主负责提供读屏语义。

卸载独立画布时调用 `photo.destroy()` 和 `film.destroy()`。父组件销毁时会清理其子组件。自行传入的 ImageBitmap 和 Blob URL 仍由调用方释放。
