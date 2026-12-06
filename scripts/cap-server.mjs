// 管理 Android assets 中的 Capacitor 配置：dev 注入 Live Reload server，release 移除。
// 源码 capacitor.config.ts 始终保持发布态，避免手工改动导致配置漂移。
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const CONFIG = resolve(ROOT, 'android/app/src/main/assets/capacitor.config.json')
const PUBLIC_DIR = resolve(ROOT, 'android/app/src/main/assets/public')

// 127.0.0.1 指向设备回环地址，配合 adb reverse 映射到电脑的 Vite。
// 不使用 localhost，避免个别设备优先解析 ::1 导致连接超时。
export const DEV_SERVER = {
  androidScheme: 'http',
  url: 'http://127.0.0.1:5173',
  cleartext: true,
}

export const DEV_PORT = 5173
export const DEBUG_PACKAGE = 'com.ghlinker.app.debug'

export function copyDistToAndroid() {
  const dist = resolve(ROOT, 'dist')
  if (!existsSync(resolve(dist, 'index.html'))) {
    throw new Error('dist/index.html 不存在，请先执行 npm run build')
  }
  mkdirSync(PUBLIC_DIR, { recursive: true })
  cpSync(resolve(dist, 'index.html'), resolve(PUBLIC_DIR, 'index.html'), { force: true })
  cpSync(resolve(dist, 'assets'), resolve(PUBLIC_DIR, 'assets'), {
    recursive: true,
    force: true,
  })
}

export function setAssetServerMode(mode) {
  if (!existsSync(CONFIG)) {
    throw new Error(`未找到 ${CONFIG}，请先执行 npx cap sync android`)
  }
  const cfg = JSON.parse(readFileSync(CONFIG, 'utf8'))
  const out = {}
  for (const [key, value] of Object.entries(cfg)) {
    if (key === 'server') continue
    out[key] = value
    if (key === 'webDir' && mode === 'dev') out.server = { ...DEV_SERVER }
  }
  writeFileSync(CONFIG, JSON.stringify(out, null, 2) + '\n')
  return out.server?.url || null
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const mode = process.argv[2]
  if (mode !== 'dev' && mode !== 'release') {
    console.error('用法: node scripts/cap-server.mjs dev|release')
    process.exit(1)
  }
  const url = setAssetServerMode(mode)
  console.log(`[cap-server] ${mode}: ${url || '离线正式包（无 server）'}`)
}
