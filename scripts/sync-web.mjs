// 把构建产物复制到 Android assets。与 `cap sync` 不同，这里只覆盖文件，不清理目录，
// 避免当前 IDE 环境的 safe-delete 拦截导致同步失败。新增 Capacitor 插件时仍需手动执行
// npx cap sync android 来更新原生工程。
import { copyDistToAndroid } from './cap-server.mjs'

copyDistToAndroid()
console.log('[sync] Web 资源已同步到 android/app/src/main/assets/public')
