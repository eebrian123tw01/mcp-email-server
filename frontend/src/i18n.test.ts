import { afterEach, describe, expect, test, vi } from 'vitest'

import { detectLanguage, LANGUAGE_STORAGE_KEY, readLanguage, saveLanguage, translate, translateDocument, translations } from './i18n'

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
      'Allowed recipients', 'Allowed senders', 'Add addresses or glob patterns such as *@example.com. * allows all recipients for sending, forwarding, and drafts. Empty blocks sending and any supplied draft recipients; recipientless drafts remain allowed.',
      'Add addresses or patterns to restrict readable senders. Empty means all senders may be read.',
      'Allow attachments to be saved as files', 'Allow attachments to be returned through MCP',
      'Decrypt PGP/MIME emails locally using GnuPG', 'Show when an email action is blocked by these settings',
      'Incoming protocol', 'Outgoing mail (optional)', 'Verify the server certificate',
      'Sent folder options', 'Save outgoing messages to Sent', 'Sent folder (optional)',
      'I reviewed these accounts and want to copy them.', 'Failed to fetch',
      'Check account setup', 'Check email search index',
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

  test('translates every reported visible Traditional Chinese label', () => {
    const reported: Record<string, string> = {
      'I reviewed these accounts and want to copy them.': '我已檢視這些帳戶，並要複製它們。',
      'Add addresses or glob patterns such as *@example.com. * allows all recipients for sending, forwarding, and drafts. Empty blocks sending and any supplied draft recipients; recipientless drafts remain allowed.': '新增地址或 glob 模式，例如 *@example.com。* 允許寄件、轉寄及草稿使用所有收件者。留空會封鎖寄件及任何提供的草稿收件者；沒有收件者的草稿仍可使用。',
      'Add addresses or patterns to restrict readable senders. Empty means all senders may be read.': '新增地址或模式以限制可讀取的寄件者。留空表示可讀取所有寄件者。',
      'Allow attachments to be saved as files': '允許將附件儲存為檔案',
      'Allow attachments to be returned through MCP': '允許透過 MCP 傳回附件',
      'Decrypt PGP/MIME emails locally using GnuPG': '使用 GnuPG 在本機解密 PGP/MIME 郵件',
      'Show when an email action is blocked by these settings': '顯示電子郵件操作遭這些設定封鎖的情況',
      'Failed to fetch': '網路要求失敗。請再試一次。',
      'More incoming mail options': '更多收信郵件選項',
      'More outgoing mail options': '更多寄信郵件選項',
      'Verify the server certificate': '驗證伺服器憑證',
      'Sent folder options': '寄件備份資料夾選項',
      'Save outgoing messages to Sent': '將寄出郵件儲存至寄件備份',
      'Sent folder (optional)': '寄件備份資料夾（選用）',
    }
    for (const [source, expected] of Object.entries(reported)) expect(translate(source, 'zh-TW')).toBe(expected)
  })

  test('translates the reported dynamic and network messages', () => {
    expect(translate('Global permissions: Read + draft, organize, send.', 'zh-TW')).toBe('全域權限：讀取 + 草稿、整理、寄信。')
    expect(translate('Effective permissions: draft, append.', 'zh-TW')).toBe('有效權限：草稿、附加。')
    expect(translate('More incoming mail options', 'zh-TW')).toBe('更多收信郵件選項')
    expect(translate('More outgoing mail options', 'zh-TW')).toBe('更多寄信郵件選項')
    expect(translate('0 accounts ready to import', 'zh-TW')).toBe('0 個帳戶已準備匯入')
    expect(translate('1 account ready to import', 'zh-TW')).toBe('1 個帳戶已準備匯入')
    expect(translate('2 accounts ready to import', 'zh-TW')).toBe('2 個帳戶已準備匯入')
    expect(translate('0 accounts ready to import', 'en')).toBe('0 accounts ready to import')
    expect(translate('1 account ready to import', 'en')).toBe('1 account ready to import')
    expect(translate('2 accounts ready to import', 'en')).toBe('2 accounts ready to import')
    expect(translate('No account changes', 'zh-TW')).toBe('沒有帳戶變更')
    expect(translate('Safety settings to copy', 'zh-TW')).toBe('要複製的安全性設定')
    expect(translate('I reviewed these changes.', 'zh-TW')).toBe('我已檢視這些變更。')
    expect(translate('Import settings', 'zh-TW')).toBe('匯入設定')
    expect(translate('Settings changed elsewhere', 'zh-TW')).toBe('設定已在其他位置變更')
    expect(translate('Failed to fetch', 'zh-TW')).toBe('網路要求失敗。請再試一次。')
  })

  test('keeps reported English source strings unchanged in English', () => {
    for (const value of [
      'I reviewed these accounts and want to copy them.',
      'Global permissions: Read + draft, organize, send.',
      'Failed to fetch',
      'Decrypt PGP/MIME emails locally using GnuPG',
    ]) expect(translate(value, 'en')).toBe(value)
  })
  test('renders the remaining dynamic labels in Traditional Chinese and restores English', () => {
    document.body.innerHTML = '<summary>More incoming mail options</summary><summary>More outgoing mail options</summary><strong>0 accounts ready to import</strong>'
    translateDocument('zh-TW')
    expect(document.body.textContent).toBe('更多收信郵件選項更多寄信郵件選項0 個帳戶已準備匯入')
    translateDocument('en')
    expect(document.body.textContent).toBe('More incoming mail optionsMore outgoing mail options0 accounts ready to import')
  })

  test('translates visible text nodes with React whitespace and dynamic fragments', () => {
    document.body.innerHTML = '<label> I reviewed these accounts and want to copy them. </label><p>Global permissions: <span>Read + draft, organize, send</span>.</p>'
    translateDocument('zh-TW')
    expect(document.body.textContent).toContain('我已檢視這些帳戶，並要複製它們。')
    expect(document.body.textContent).toContain('全域權限： 讀取 + 草稿、整理、寄信。')
    translateDocument('en')
    expect(document.body.textContent).toContain('I reviewed these accounts and want to copy them.')
    expect(document.body.textContent).toContain('Global permissions: Read + draft, organize, send.')
  })
})
