import { createApp } from 'vue'
import { Capacitor } from '@capacitor/core'
import { SplashScreen } from '@capacitor/splash-screen'
import { StatusBar, Style } from '@capacitor/status-bar'
import App from './App.vue'
import router from './router'
import { useAppStore } from './stores/app'
import './styles/theme.css'

async function bootstrap(): Promise<void> {
  await useAppStore().load()

  if (Capacitor.isNativePlatform()) {
    try {
      await StatusBar.setOverlaysWebView({ overlay: false })
      await StatusBar.setStyle({ style: Style.Light })
      await StatusBar.setBackgroundColor({ color: '#F7F9FC' })
      await SplashScreen.hide()
    } catch {
      // 某些定制 ROM 可能不支持全部状态栏接口
    }
  }

  createApp(App).use(router).mount('#app')
}

void bootstrap()
