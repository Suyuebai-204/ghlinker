// 一键打包 Android release APK：cap sync -> gradle assembleRelease -> apksigner 签名 -> 校验。
// 参考 H:\GequBao Android\build-android.cmd，密钥由本地 release.keystore（不入库）或环境变量提供。
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setAssetServerMode } from './cap-server.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const ANDROID_DIR = resolve(ROOT, 'android')
const IS_WIN = process.platform === 'win32'

const DEFAULT_JAVA_HOME = 'H:\\Android studio\\jbr'
const DEFAULT_BUILD_TOOLS = 'H:\\android\\Sdk\\build-tools\\37.0.0'
const BUILD_TOOLS = process.env.ANDROID_BUILD_TOOLS || DEFAULT_BUILD_TOOLS
const KEYSTORE = process.env.GHLINKER_KEYSTORE || resolve(ROOT, 'release.keystore')
const ALIAS = process.env.GHLINKER_KS_ALIAS || 'ghlinker'
const PASSWORD = process.env.GHLINKER_KS_PASS
const APK_UNSIGNED = resolve(ANDROID_DIR, 'app/build/outputs/apk/release/app-release-unsigned.apk')
const APK_SIGNED = resolve(ANDROID_DIR, 'app/build/outputs/apk/release/app-release.apk')

if (!process.env.JAVA_HOME) process.env.JAVA_HOME = DEFAULT_JAVA_HOME
process.env.PATH = `${BUILD_TOOLS};${join(process.env.JAVA_HOME, 'bin')};${process.env.PATH || ''}`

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

const apksignerCandidate = join(BUILD_TOOLS, IS_WIN ? 'apksigner.bat' : 'apksigner')
const APKSIGNER = existsSync(apksignerCandidate) ? apksignerCandidate : 'apksigner'

function main() {
  if (!PASSWORD) {
    throw new Error('未设置 GHLINKER_KS_PASS，请在环境变量中配置签名密钥密码后再打包。')
  }
  if (!existsSync(KEYSTORE)) {
    throw new Error(
      `未找到签名密钥 ${KEYSTORE}。请生成密钥，或设置 GHLINKER_KEYSTORE / GHLINKER_KS_ALIAS / GHLINKER_KS_PASS。`,
    )
  }

  console.log('[build] JAVA_HOME:', process.env.JAVA_HOME)
  console.log('[build] build-tools:', BUILD_TOOLS)
  console.log('[build] 签名密钥:', KEYSTORE)

  console.log('[build] 构建 Web 资源并同步 Capacitor...')
  run('npm', ['run', 'cap:sync'], { cwd: ROOT })

  console.log('[build] 确保正式包配置不含 dev server...')
  setAssetServerMode('release')

  console.log('[build] 编译 release APK...')
  run('gradlew.bat', ['assembleRelease'], { cwd: ANDROID_DIR })

  if (!existsSync(APK_UNSIGNED)) {
    throw new Error(`未找到未签名 APK: ${APK_UNSIGNED}`)
  }

  console.log('[build] 使用 apksigner 签名...')
  run(APKSIGNER, [
    'sign',
    '--ks',
    KEYSTORE,
    '--ks-key-alias',
    ALIAS,
    '--ks-pass',
    `pass:${PASSWORD}`,
    '--key-pass',
    `pass:${PASSWORD}`,
    '--out',
    APK_SIGNED,
    APK_UNSIGNED,
  ])

  console.log('[build] 校验签名...')
  run(APKSIGNER, ['verify', APK_SIGNED])

  console.log('')
  console.log('[build] 完成！正式版 APK:')
  console.log(' ', APK_SIGNED)
}

try {
  main()
} catch (error) {
  console.error(`\n[build] 失败: ${error.message}`)
  process.exit(1)
}
