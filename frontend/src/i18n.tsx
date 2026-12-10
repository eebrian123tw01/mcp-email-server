import { useCallback, useEffect, useState } from 'react'

export type Language = 'en' | 'zh-TW'

export const LANGUAGE_STORAGE_KEY = 'mcp-email-server-management-language'

const traditionalChineseTags = /^(zh[-_]?(tw|hk|mo|hant)([-_]|$)|zh[-_]?(hant)([-_]|$))/i

export function detectLanguage(languages: readonly string[] | undefined = undefined): Language {
  const browserLanguages = languages ?? (typeof navigator === 'undefined' ? [] : navigator.languages?.length ? navigator.languages : [navigator.language])
  return browserLanguages.some((tag) => traditionalChineseTags.test(tag)) ? 'zh-TW' : 'en'
}

export function readLanguage(): Language {
  try {
    const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY)
    if (saved === 'en' || saved === 'zh-TW') return saved
  } catch {
    // Storage can be unavailable in private browsing; use locale detection.
  }
  return detectLanguage()
}

export function saveLanguage(language: Language): void {
  try { window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language) } catch { /* best effort */ }
}

const translations: Record<string, string> = {
  'Skip to main content': '跳至主要內容',
  'Local Email': '本機電子郵件',
  'Account settings': '帳戶設定',
  'Private local session': '私人本機工作階段',
  'Signing out…': '正在登出…',
  'Sign out': '登出',
  'Settings sections': '設定區段',
  'Email accounts': '電子郵件帳戶',
  'Settings & help': '設定與說明',
  'This interface manages settings only. It cannot read mail.': '此介面僅管理設定，無法讀取郵件。',
  'Available only on this device': '僅在此裝置上提供',
  'Securing this local settings session…': '正在保護本機設定工作階段…',
  'Session unavailable': '工作階段無法使用',
  'Open a fresh settings link': '開啟新的設定連結',
  'Session ended': '工作階段已結束',
  'Signed out': '已登出',
  'The local settings session was invalidated. You can close this tab safely.': '本機設定工作階段已失效，您可以安全地關閉此分頁。',
  'Language': '語言',
  'English': 'English',
  '繁體中文': '繁體中文',
  'Account setup status': '帳戶設定狀態',
  'Loading account settings…': '正在載入帳戶設定…',
  'Checking the local configuration.': '正在檢查本機設定。',
  'Account settings are unavailable': '帳戶設定無法使用',
  'Existing settings need attention': '現有設定需要注意',
  'Existing email settings found': '找到現有電子郵件設定',
  'Import existing settings': '匯入現有設定',
  'Account storage is not ready': '帳戶儲存空間尚未準備好',
  'Prepare account settings': '準備帳戶設定',
  'This stays private on your device.': '資料會保留在您的裝置上。',
  'Ready to import your existing accounts': '現有帳戶已準備好匯入',
  'Review import': '檢視匯入內容',
  'Account settings ready': '帳戶設定已準備好',
  'Your accounts are ready': '您的帳戶已準備好',
  'Use these accounts': '使用這些帳戶',
  'Email accounts configured': '電子郵件帳戶已設定',
  'Setup needs attention': '設定需要注意',
  'Setup details': '設定詳細資料',
  'Next restart will use': '下次重新啟動將使用',
  'Mail server is using': '郵件伺服器目前使用',
  'Setup version': '設定版本',
  'Settings file': '設定檔',
  'Refresh status': '重新整理狀態',
  'Use previous settings after restart': '重新啟動後使用先前設定',
  'Optional controls': '選用控制項',
  'Most people do not need anything here. Open a section only when you want to copy earlier settings, adjust permissions, restrict sending, or troubleshoot.': '大多數人不需要使用這裡的功能。只有在您要複製先前設定、調整權限、限制寄件或疑難排解時，才開啟相關區段。',
  'Review and copy accounts from an earlier file or environment setup.': '檢視並複製先前檔案或環境設定中的帳戶。',
  'Sending & attachment safety': '寄件與附件安全性',
  'Set default mutation grants, restrict senders and recipients, or allow attachment files.': '設定預設變更權限、限制寄件者與收件者，或允許附件檔案。',
  'Troubleshooting': '疑難排解',
  'Check account setup and email search for problems.': '檢查帳戶設定與電子郵件搜尋問題。',
}

export function translate(value: string, language: Language): string {
  if (language === 'zh-TW') return translations[value] ?? value
  const original = Object.entries(translations).find(([, translated]) => translated === value)?.[0]
  return original ?? value
}

function translateDocument(language: Language): void {
  if (typeof document === 'undefined') return
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  let node: Node | null
  while ((node = walker.nextNode())) nodes.push(node as Text)
  for (const text of nodes) {
    const original = text.textContent ?? ''
    const translated = translate(original, language)
    if (translated !== original) text.textContent = translated
  }
  document.querySelectorAll<HTMLElement>('[aria-label], [title], [placeholder]').forEach((element) => {
    for (const attribute of ['aria-label', 'title', 'placeholder']) {
      const value = element.getAttribute(attribute)
      if (value) element.setAttribute(attribute, translate(value, language))
    }
  })
}

export function useLanguage(): [Language, (language: Language) => void] {
  const [language, setLanguage] = useState<Language>(readLanguage)
  const changeLanguage = useCallback((next: Language) => {
    saveLanguage(next)
    setLanguage(next)
  }, [])
  useEffect(() => {
    translateDocument(language)
    const observer = new MutationObserver(() => translateDocument(language))
    observer.observe(document.body, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [language])
  return [language, changeLanguage]
}
