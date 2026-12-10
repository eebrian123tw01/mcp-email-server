import { afterEach, describe, expect, test, vi } from 'vitest'

import { detectLanguage, LANGUAGE_STORAGE_KEY, readLanguage, saveLanguage } from './i18n'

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

  test('persists an explicit Traditional Chinese choice', () => {
    saveLanguage('zh-TW')
    expect(readLanguage()).toBe('zh-TW')
  })
})
