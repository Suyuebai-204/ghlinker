import { Browser } from '@capacitor/browser'
import { Clipboard } from '@capacitor/clipboard'
import { Haptics, ImpactStyle } from '@capacitor/haptics'
import { Toast } from '@capacitor/toast'

export async function notify(message: string, withHaptic = true): Promise<void> {
  try {
    await Toast.show({ text: message, duration: 'short', position: 'bottom' })
  } catch {
    // Toast 在浏览器预览中不可用时静默降级
  }
  if (withHaptic) {
    try {
      await Haptics.impact({ style: ImpactStyle.Light })
    } catch {
      // 忽略不支持振动的设备
    }
  }
}

export async function copyText(text: string, successMessage = '已复制到剪贴板'): Promise<void> {
  try {
    await Clipboard.write({ string: text })
    await notify(successMessage)
  } catch {
    await notify('复制失败，请重试')
  }
}

export async function readClipboard(): Promise<string> {
  try {
    const result = await Clipboard.read()
    return result.value ?? ''
  } catch {
    return ''
  }
}

export async function openExternal(url: string): Promise<void> {
  try {
    await Browser.open({ url, presentationStyle: 'popover' })
  } catch {
    await notify('无法打开浏览器')
  }
}
