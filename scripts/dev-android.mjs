// 一键真机 Live Reload 调试：检查设备 -> 启动 Vite -> adb reverse -> 同步带 server 的配置
// -> 构建安装 debug 包 -> 启动 App。参考 H:\GequBao Android\scripts\dev-android.mjs。
import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import http from 'node:http'
import { setAssetServerMode, DEV_SERVER, DEV_PORT, DEBUG_PACKAGE } from './cap-server.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const ANDROID_DIR = resolve(ROOT, 'android')
const IS_WIN = process.platform === 'win32'

if (!process.env.JAVA_HOME) process.env.JAVA_HOME = 'H:\\Android studio\\jbr'

function commandLine(cmd, args) {
  const quote = (value) => (/[\s&]/.test(value) && !value.startsWith('"') ? `"${value}"` : value)
  const line = [cmd, ...args].map(quote).join(' ')
  return IS_WIN ? { command: 'cmd.exe', args: ['/c', line] } : { command: cmd, args }
}

function run(cmd, args, opts = {}) {
  const { command, args: realArgs } = commandLine(cmd, args)
  const result = spawnSync(command, realArgs, { stdio: 'inherit', ...opts })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`命令失败: ${cmd} ${args.join(' ')} (exit ${result.status})`)
  return result
}

function capture(cmd, args) {
  const { command, args: realArgs } = commandLine(cmd, args)
  const result = spawnSync(command, realArgs, { encoding: 'utf8' })
  return { status: result.status, out: (result.stdout || '') + (result.stderr || '') }
}

function findDevice() {
  const result = capture('adb', ['devices'])
  const lines = result.out.split(/\r?\n/).slice(1).map((s) => s.trim()).filter(Boolean)
  const devices = lines.filter((line) => /\tdevice$/.test(line)).map((line) => line.split(/\s+/)[0])
  if (!devices.length) {
    const bad = lines.filter((line) => /\t(unauthorized|offline)/.test(line))
    throw new Error(
      `没有可用的 adb 设备${bad.length ? `（${bad.join(', ')}）` : ''}。请连接 USB 并在手机上允许 USB 调试。`,
    )
  }
  return devices[0]
}

function ensureReverse() {
  capture('adb', ['reverse', '--remove', `tcp:${DEV_PORT}`])
  const result = capture('adb', ['reverse', `tcp:${DEV_PORT}`, `tcp:${DEV_PORT}`])
  const list = capture('adb', ['reverse', '--list']).out
  if (result.status !== 0 || !list.includes(`tcp:${DEV_PORT}`)) {
    throw new Error(`adb reverse 建立失败: ${result.out.trim()}`)
  }
}

function pingVite() {
  return new Promise((done) => {
    const req = http.get(`${DEV_SERVER.url}/`, (res) => {
      res.resume()
      done(res.statusCode === 200)
    })
    req.setTimeout(1000, () => {
      req.destroy()
      done(false)
    })
    req.on('error', () => done(false))
  })
}

async function waitVite() {
  const deadline = Date.now() + 30000
  while (Date.now() < deadline) {
    if (await pingVite()) return
    if (vite && vite.exitCode != null) throw new Error('Vite dev server 提前退出，请检查端口 5173 是否被占用')
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 400))
  }
  throw new Error('Vite dev server 30 秒内未就绪')
}

let vite = null
let restored = false
let reusedVite = false

function cleanup() {
  if (!restored) {
    try {
      setAssetServerMode('release')
    } catch {
      // 同步前失败时 assets 配置可能尚不存在
    }
    restored = true
  }
}

process.on('SIGINT', () => {
  console.log(reusedVite ? '\n[dev] 结束调试（外部 Vite 保持运行）...' : '\n[dev] 结束调试，关闭 Vite...')
  cleanup()
  if (vite?.pid && IS_WIN) {
    spawnSync('taskkill.exe', ['/PID', String(vite.pid), '/T', '/F'], { stdio: 'ignore' })
  }
  process.exit(0)
})

async function main() {
  const device = findDevice()
  console.log(`[dev] 设备: ${device}`)

  if (!existsSync(resolve(ROOT, 'dist/index.html'))) {
    console.log('[dev] dist 不存在，先执行 npm run build 生成占位资源...')
    run('npm', ['run', 'build'], { cwd: ROOT })
  }

  try {
    reusedVite = await pingVite()
    if (reusedVite) {
      console.log(`[dev] 复用已运行的 Vite: ${DEV_SERVER.url}`)
    } else {
      const { command, args } = commandLine('npm', ['run', 'dev'])
      vite = spawn(command, args, { cwd: ROOT, stdio: 'inherit' })
      await waitVite()
      console.log(`[dev] Vite 已就绪: ${DEV_SERVER.url}`)
    }

    ensureReverse()
    console.log(`[dev] adb reverse tcp:${DEV_PORT} 已建立`)

    console.log('[dev] 同步 Web 资源...')
    run('npm', ['run', 'cap:sync'], { cwd: ROOT })

    setAssetServerMode('dev')
    restored = false
    console.log('[dev] 已向 assets 配置写入 Live Reload 地址')

    console.log('[dev] 构建并安装 debug 包（包名 com.ghlinker.app.debug，可与正式包共存）...')
    run('gradlew.bat', ['installDebug'], { cwd: ANDROID_DIR })

    const launched = capture('adb', [
      'shell',
      'monkey',
      '-p',
      DEBUG_PACKAGE,
      '-c',
      'android.intent.category.LAUNCHER',
      '1',
    ])
    if (launched.status !== 0 || /No activities found|Error type/i.test(launched.out)) {
      throw new Error(`启动 App 失败: ${launched.out.trim()}`)
    }

    console.log('')
    console.log('[dev] 调试已就绪：')
    console.log(`      页面来源 ${DEV_SERVER.url}（改动源码即热更新）`)
    console.log(`      设备包名 ${DEBUG_PACKAGE}，与正式包互不影响`)
    console.log(reusedVite
      ? '      结束调试请自行关闭那个 Vite 窗口'
      : '      按 Ctrl+C 结束（会自动关闭 Vite 并还原配置）')
  } finally {
    cleanup()
  }
}

main().catch((error) => {
  cleanup()
  console.error(`\n[dev] 失败: ${error.message}`)
  if (vite?.pid && IS_WIN) {
    spawnSync('taskkill.exe', ['/PID', String(vite.pid), '/T', '/F'], { stdio: 'ignore' })
  }
  process.exit(1)
})
