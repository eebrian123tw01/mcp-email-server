import { afterEach, describe, expect, test, vi } from 'vitest'

import { detectLanguage, LANGUAGE_STORAGE_KEY, readLanguage, saveLanguage, translate, translations } from './i18n'

afterEach(() => {
  window.localStorage.clear()
  vi.restoreAllMocks()
})

describe('language selection', () => {
  test.each([
    ['zh-TW', 'zh-TW'],
    ['zh-Hant', 'zh-TW'],
    ['zh-HK', 'zh-TW'],
    ['zh-Hant-HK', 'zh-TW'],
  ])('detects Traditional Chinese locale %s', (locale, expected) => {
    expect(detectLanguage([locale])).toBe(expected)
  })

  test.each(['en-US', 'ja-JP', 'zh-CN', 'fr-FR'])('falls back to English for %s', (locale) => {
    expect(detectLanguage([locale])).toBe('en')
  })

  test('prefers the first Traditional Chinese browser language', () => {
    expect(detectLanguage(['en-US', 'zh-HK'])).toBe('zh-TW')
  })

  test('uses navigator.language when navigator.languages is empty', () => {
    vi.stubGlobal('navigator', { languages: [], language: 'zh-Hant' })
    expect(detectLanguage()).toBe('zh-TW')
  })

  test('uses saved preference instead of browser locale', () => {
    vi.stubGlobal('navigator', { languages: ['zh-TW'], language: 'zh-TW' })
    saveLanguage('en')
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en')
    expect(readLanguage()).toBe('en')
  })

  test('keeps the management UI source strings covered by Traditional Chinese translations', () => {
    const required = [
      'Email accounts', 'Settings & help', 'Add email account', 'Account permissions',
      'Incoming mail server', 'Outgoing mail (optional)', 'Password', 'Remove account',
      'Import existing settings', 'Sending & attachment safety', 'Troubleshooting',
      'Allowed recipients', 'Allowed senders', 'Check account setup', 'Check email search index',
      'Review the latest settings', 'Got it',
    ]
    for (const key of required) {
      expect(translations[key], `missing translation for ${key}`).toBeTruthy()
      expect(translate(key, 'zh-TW'), `untranslated string ${key}`).not.toBe(key)
    }
  })

  test('translates interpolated status, notification, and accessible-label messages', () => {
    expect(translate('Edit alex@example.com', 'zh-TW')).toBe('編輯 alex@example.com')
    expect(translate('Cleanup complete. 2 item(s) removed.', 'zh-TW')).toBe('清理完成。已移除 2 個項目。')
    expect(translate('Remove tag 2: work', 'zh-TW')).toBe('移除標籤 2：work')
    expect(translate('IMAP password saved.', 'zh-TW')).toBe('IMAP 密碼已儲存。')
  })

  test('persists an explicit Traditional Chinese choice', () => {
    saveLanguage('zh-TW')
    expect(readLanguage()).toBe('zh-TW')
  })
})
