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

/**
 * The English strings are the source of truth. Keep this table complete for
 * text rendered by the management UI; protocol names and identifiers stay in
 * English intentionally. Dynamic messages are handled by translateDynamic.
 */
export const translations: Readonly<Record<string, string>> = {
  'Skip to main content': '跳至主要內容', 'Local Email': '本機電子郵件', 'Account settings': '帳戶設定',
  'Private local session': '私人本機工作階段', 'Signing out…': '正在登出…', 'Sign out': '登出',
  'Settings sections': '設定區段', 'Email accounts': '電子郵件帳戶',
  'This interface manages settings only. It cannot read mail.': '此介面僅管理設定，無法讀取郵件。',
  'Available only on this device': '僅在此裝置上提供', 'Securing this local settings session…': '正在保護本機設定工作階段…',
  'Session unavailable': '工作階段無法使用', 'Open a fresh settings link': '開啟新的設定連結', 'Session ended': '工作階段已結束',
  'Close this tab and run mcp-email-server ui again if the local process was restarted or this one-time link was already used.': '如果本機程序已重新啟動，或此一次性連結已使用過，請關閉此分頁並再次執行 mcp-email-server ui。',
  'Signed out': '已登出', 'The local settings session was invalidated. You can close this tab safely.': '本機設定工作階段已失效，您可以安全地關閉此分頁。',
  'Language': '語言', 'English': 'English', '繁體中文': '繁體中文',
  'Account setup status': '帳戶設定狀態', 'Loading account settings…': '正在載入帳戶設定…', 'Checking the local configuration.': '正在檢查本機設定。',
  'Account settings are unavailable': '帳戶設定無法使用', 'Existing settings need attention': '現有設定需要注意', 'Existing email settings found': '找到現有電子郵件設定',
  'Import existing settings': '匯入現有設定', 'Account storage is not ready': '帳戶儲存空間尚未準備好', 'Prepare account settings': '準備帳戶設定',
  'Preparing account settings…': '正在準備帳戶設定…', 'This stays private on your device.': '資料會保留在您的裝置上。',
  'Ready to import your existing accounts': '現有帳戶已準備好匯入', 'Review import': '檢視匯入內容', 'Account settings ready': '帳戶設定已準備好',
  'Add your first account when you’re ready. You only need an email address and password to start.': '準備好後即可新增第一個帳戶。開始使用只需要電子郵件地址和密碼。',
  'Your accounts are ready': '您的帳戶已準備好', 'Use these accounts': '使用這些帳戶', 'Email accounts configured': '電子郵件帳戶已設定',
  'Setup needs attention': '設定需要注意', 'Setup details': '設定詳細資料', 'Next restart will use': '下次重新啟動將使用',
  'Mail server is using': '郵件伺服器目前使用', 'Setup version': '設定版本', 'Settings file': '設定檔', 'Refresh status': '重新整理狀態',
  'Use previous settings after restart': '重新啟動後使用先前設定', 'Optional controls': '選用控制項',
  'Most people do not need anything here. Open a section only when you want to copy earlier settings, adjust permissions, restrict sending, or troubleshoot.': '大多數人不需要使用這裡的功能。只有在您要複製先前設定、調整權限、限制寄件或疑難排解時，才開啟相關區段。',
  'Review and copy accounts from an earlier file or environment setup.': '檢視並複製先前檔案或環境設定中的帳戶。',
  'Sending & attachment safety': '寄件與附件安全性', 'Set default mutation grants, restrict senders and recipients, or allow attachment files.': '設定預設變更權限、限制寄件者與收件者，或允許附件檔案。',
  'Troubleshooting': '疑難排解', 'Check account setup and email search for problems.': '檢查帳戶設定與電子郵件搜尋問題。',
  'Email account': '電子郵件帳戶', 'Add email account': '新增電子郵件帳戶', 'Add an inbox or update its account and password settings.': '新增收件匣，或更新其帳戶與密碼設定。', 'Back to accounts': '返回帳戶', 'Back to email accounts': '返回電子郵件帳戶',
  'Update this account. Saved passwords will not change.': '更新此帳戶。已儲存的密碼不會變更。', 'Enter your email address and password. Common server settings are filled in automatically.': '輸入電子郵件地址和密碼。常見的伺服器設定會自動填入。',
  'Email address': '電子郵件地址', 'Name shown on sent mail': '寄出郵件顯示的名稱', 'Password or app password': '密碼或應用程式密碼', 'Some email services require an app password.': '部分電子郵件服務需要應用程式密碼。',
  'Account permissions': '帳戶權限', 'Inherit global mutation grants': '繼承全域變更權限', 'Inherited from global policy': '繼承自全域原則', 'Account override (replaces global grants)': '帳戶覆寫（取代全域權限）',
  'Permission source:': '權限來源：',
  'Allows raw mailbox deletion, expunge and arbitrary flags or keywords, without focused-tool safeguards. IMAP requires organize/delete/append grants, unrestricted senders and attachment-content access. SMTP requires send permission and an explicit * recipient policy. Disabled by default; never inherited.': '允許直接刪除信箱、expunge 及任意旗標或關鍵字，不受專用工具安全防護限制。IMAP 需要 organize/delete/append 權限、不受限的寄件者及附件內容存取權。SMTP 需要寄信權限及明確的 * 收件者原則。預設停用，絕不繼承。',
  'Allow advanced protocol commands': '允許進階通訊協定指令', 'Drafts mailbox (optional)': '草稿信箱（選用）', 'Mailbox used by save_draft. Leave empty to discover a unique provider Drafts special-use mailbox; this does not grant draft permission.': 'save_draft 使用的信箱。留空以尋找唯一的服務提供者 Drafts 特殊用途信箱；這不會授予草稿權限。',
  'Advanced account settings': '進階帳戶設定', 'Account nickname': '帳戶暱稱', 'Identifies this account in MCP tools and command-line commands. It is not shown to email recipients.': '此名稱用於 MCP 工具和命令列指令中識別帳戶，不會顯示給電子郵件收件者。',
  'Incoming mail server': '收信郵件伺服器', 'Outgoing mail server': '寄信郵件伺服器', 'More incoming mail options': '更多收信郵件選項', 'More outgoing mail options': '更多寄信郵件選項',
  'Incoming protocol': '收信通訊協定', 'Port': '連接埠', 'Login name': '登入名稱', 'Security': '安全性', 'Encrypted connection (recommended)': '加密連線（建議）', 'No encryption': '不加密', 'Verify the server certificate': '驗證伺服器憑證',
  'IMAP (folders, flags, search)': 'IMAP（資料夾、旗標、搜尋）', 'POP3 (single inbox, UIDL polling)': 'POP3（單一收件匣、UIDL 輪詢）',
  'Email tags (optional)': '電子郵件標籤（選用）', 'Map clear names used by MCP to IMAP keywords for this account.': '將 MCP 使用的易懂名稱對應至此帳戶的 IMAP 關鍵字。', 'Name': '名稱', 'IMAP keyword': 'IMAP 關鍵字', 'Description (optional)': '說明（選用）', 'Writable through MCP': '可透過 MCP 寫入', 'Remove': '移除', 'Add tag': '新增標籤',
  'Outgoing mail (optional)': '寄信郵件（選用）', 'Enable this only if you want to send from this address.': '只有在您要從此地址寄信時才啟用。', 'Enable sending': '啟用寄信', 'Pause this account before adding outgoing mail.': '新增寄信郵件前，請先暫停此帳戶。', 'Remove the saved SMTP password in Password before disabling outgoing mail.': '停用寄信郵件前，請先在「密碼」中移除已儲存的 SMTP 密碼。', 'Outgoing mail password': '寄信郵件密碼', 'Usually the same password or app password.': '通常與密碼或應用程式密碼相同。', 'Add the password next': '接著新增密碼', 'Save these details, then open Password for this account.': '儲存這些詳細資料後，再開啟此帳戶的「密碼」。', 'Sent folder options': '寄件備份資料夾選項', 'Save outgoing messages to Sent': '將寄出郵件儲存至寄件備份', 'Sent folder (optional)': '寄件備份資料夾（選用）', 'Choose automatically': '自動選擇',
  'Saving…': '正在儲存…', 'Save changes': '儲存變更', 'Add account': '新增帳戶', 'SMTP server added. Open Password to save its password before enabling this account.': '已新增 SMTP 伺服器。啟用此帳戶前，請開啟「密碼」儲存其密碼。', 'Outgoing mail disabled for this account.': '已停用此帳戶的寄信郵件。', 'Account settings saved.': '帳戶設定已儲存。', 'Account created, but old password data still needs cleanup. Use Clean up old password data from the accounts page.': '帳戶已建立，但舊密碼資料仍需清理。請從帳戶頁面使用「清理舊密碼資料」。', 'Email account added.': '已新增電子郵件帳戶。',
  'Password maintenance': '密碼維護', 'Old password data needs cleanup': '舊密碼資料需要清理', 'Clean up old password data': '清理舊密碼資料', 'Cleaning up…': '正在清理…', 'No email accounts yet': '尚未有電子郵件帳戶', 'Start with your email address and password. Connection settings are filled in automatically and remain editable.': '先輸入電子郵件地址和密碼。連線設定會自動填入，且仍可編輯。', 'Add your first account': '新增第一個帳戶', 'Enabled': '已啟用', 'Paused': '已暫停', 'Password': '密碼', 'Edit': '編輯', 'More': '更多', 'Pause account': '暫停帳戶', 'Enable account': '啟用帳戶', 'Remove account': '移除帳戶', 'Receive only': '僅接收', 'Ready': '就緒', 'Password missing': '缺少密碼', 'Cleanup needed': '需要清理', 'No password saved': '未儲存密碼', 'Password saved': '已儲存密碼', 'Password removed; cleanup needed': '密碼已移除；需要清理', 'Refresh accounts': '重新整理帳戶', 'Account list refreshed.': '帳戶清單已重新整理。', 'The saved account list is temporarily unavailable.': '已儲存的帳戶清單暫時無法使用。', 'Refresh the account list before making another change. Out-of-date account details will not be reused.': '進行其他變更前，請先重新整理帳戶清單。不會重複使用過時的帳戶詳細資料。', 'Loading email accounts…': '正在載入電子郵件帳戶…', 'Old password data still needs cleanup.': '舊密碼資料仍需清理。', 'Cleanup complete.': '清理完成。',
  'Saved password': '已儲存的密碼', 'Passwords go directly to secure storage on this device and are cleared from the page after every action.': '密碼會直接存入此裝置的安全儲存空間，且每次操作後都會從頁面清除。', 'Mail service': '郵件服務', 'Incoming mail (IMAP)': '收信郵件（IMAP）', 'Outgoing mail (SMTP)': '寄信郵件（SMTP）', 'New password or app password': '新密碼或應用程式密碼', 'Working…': '處理中…', 'Save password': '儲存密碼', 'Remove password': '移除密碼', 'Pause this account before removing its saved password.': '移除已儲存的密碼前，請先暫停此帳戶。', 'Remove saved password': '移除已儲存的密碼', 'The password was detached, but cleanup is still required.': '密碼已解除連結，但仍需清理。', 'No account setup problems found.': '找不到帳戶設定問題。',
  'Settings & help': '設定與說明', 'Import email accounts': '匯入電子郵件帳戶', 'Existing configuration': '現有設定', 'Check again': '再次檢查', 'Nothing is copied until you review and confirm. The original settings are left unchanged.': '在您檢視並確認前，不會複製任何資料。原始設定會保持不變。', 'Review the source before copying any settings.': '複製任何設定前，請先檢視來源。', 'Prepare a private copy, then review exactly what will be imported.': '準備私人副本，然後確實檢視要匯入的內容。', 'Finish setup to verify the saved passwords and use these settings.': '完成設定以驗證已儲存的密碼並使用這些設定。', 'I reviewed these accounts and want to copy them.': '我已檢視這些帳戶，並要複製它們。', 'I reviewed these changes.': '我已檢視這些變更。', 'Your original settings stay in place.': '原始設定會保持不變。', 'No account changes': '沒有帳戶變更', 'No previous accounts': '沒有先前帳戶', 'Safety settings to copy': '要複製的安全性設定', 'Default permissions': '預設權限', 'None; sending is off': '無；寄件功能已關閉', 'All senders': '所有寄件者', 'Save attachments as files': '將附件儲存為檔案', 'Return attachments through MCP': '透過 MCP 傳回附件', 'Decrypt PGP/MIME locally': '在本機解密 PGP/MIME', 'Report blocked actions': '回報遭封鎖的操作', 'Import settings': '匯入設定', 'This account allows advanced protocol commands, including mailbox deletion and expunge.': '此帳戶允許進階通訊協定指令，包括刪除信箱和 expunge。', 'Created': '建立時間', 'Source ID:': '來源 ID：', 'Account settings version:': '帳戶設定版本：', 'safety settings version:': '安全性設定版本：', 'Checking existing settings…': '正在檢查現有設定…', 'account ready to import': '個帳戶已準備匯入', 'Safety settings will also be copied.': '安全性設定也會一併複製。', 'Safety settings are already up to date.': '安全性設定已是最新。', 'These account types cannot be copied automatically:': '這些帳戶類型無法自動複製：', 'Source details': '來源詳細資料', 'Technical preview details': '技術預覽詳細資料', 'Finish setup': '完成設定', 'Import accounts': '匯入帳戶', 'Accounts are already copied.': '帳戶已複製。', 'The earlier settings will stay unchanged.': '先前的設定會保持不變。', 'Advanced protocol commands are enabled in this source, including raw mailbox deletion and expunge. This permission will be copied.': '此來源已啟用進階通訊協定指令，包括直接刪除信箱和 expunge。此權限會一併複製。', 'Not configured': '未設定', 'Default Sent folder': '預設寄件備份資料夾', 'Off': '關閉', 'Incoming:': '收信：', 'Outgoing:': '寄信：', 'Sent copy:': '寄件備份：', 'password from': '密碼來源：', 'secure password storage': '安全密碼儲存空間', 'the environment setup': '環境設定', 'the earlier settings file': '先前的設定檔', 'Add missing password': '新增缺少的密碼', 'Already imported': '已匯入', 'Needs review': '需要檢視', 'One or more accounts conflict with saved settings. Resolve them before importing.': '一個或多個帳戶與已儲存設定衝突。請先解決衝突再匯入。',
  'Diagnostics': '診斷', 'Troubleshooting checks': '疑難排解檢查', 'Run these only when setup or email search is not working. Results never contain passwords or mail content.': '只有在設定或電子郵件搜尋無法運作時才執行這些檢查。結果不會包含密碼或郵件內容。', 'Check account setup': '檢查帳戶設定', 'Running…': '執行中…', 'Account setup': '帳戶設定', 'Enabled accounts': '已啟用帳戶', 'Old passwords to clean up': '待清理的舊密碼', 'Email search': '電子郵件搜尋', 'Check email search index': '檢查電子郵件搜尋索引', 'Checking…': '檢查中…', 'Working': '運作中', 'Needs attention': '需要注意', 'Unavailable': '無法使用', 'Accounts ready for search': '可供搜尋的帳戶', 'Search updates pending': '待處理的搜尋更新', 'Email search is working.': '電子郵件搜尋運作正常。', 'Some accounts are not fully available in search yet.': '部分帳戶尚未完全提供搜尋功能。', 'Email search status is unavailable.': '電子郵件搜尋狀態無法使用。',
  'Mutation grants': '變更權限', 'Permission preset': '權限預設集', 'Read/write': '讀取／寫入', 'Read only': '僅讀取', 'Draft assistant': '草稿助理', 'Organizer': '整理工具', 'Custom': '自訂', 'Presets only edit these five grants. Reading is always available; other safety and provider checks still apply.': '預設集只會編輯這五項權限。讀取一律可用；其他安全性和服務提供者檢查仍會套用。', 'Draft — save drafts': '草稿 — 儲存草稿', 'Organize — flags, tags, move and archive': '整理 — 旗標、標籤、移動和封存', 'Delete — trash or delete messages': '刪除 — 移至垃圾桶或刪除郵件', 'Send — send, reply and forward': '寄信 — 寄送、回覆和轉寄', 'Append — import messages': '附加 — 匯入郵件', 'Read only (no mutations)': '僅讀取（無變更權限）',
  'Global permissions:': '全域權限：', 'Global defaults apply to accounts that inherit. Account overrides replace this list; an explicit empty account list remains read-only regardless of global defaults.': '全域預設值會套用至繼承權限的帳戶。帳戶覆寫會取代此清單；明確的空帳戶清單無論全域預設值為何都保持僅讀取。', 'Safety settings': '安全性設定', 'Allowed recipients': '允許的收件者', 'Recipient': '收件者', 'Add recipient': '新增收件者', 'Allowed senders': '允許的寄件者', 'Sender pattern': '寄件者模式', 'Add sender pattern': '新增寄件者模式', 'Add addresses or glob patterns such as *@example.com. * allows all recipients for sending, forwarding, and drafts. Empty blocks sending and any supplied draft recipients; recipientless drafts remain allowed.': '新增地址或 glob 模式，例如 *@example.com。* 允許寄件、轉寄及草稿使用所有收件者。留空會封鎖寄件及任何提供的草稿收件者；沒有收件者的草稿仍可使用。', 'Add addresses or patterns to restrict readable senders. Empty means all senders may be read.': '新增地址或模式以限制可讀取的寄件者。留空表示可讀取所有寄件者。', 'Allow attachments to be saved as files': '允許將附件儲存為檔案', 'Allow attachments to be returned through MCP': '允許透過 MCP 傳回附件', 'Decrypt PGP/MIME emails locally using GnuPG': '使用 GnuPG 在本機解密 PGP/MIME 郵件', 'Show when an email action is blocked by these settings': '顯示電子郵件操作遭這些設定封鎖的情況', 'Save safety settings': '儲存安全性設定', 'Safety settings saved.': '安全性設定已儲存。', 'Loading safety settings…': '正在載入安全性設定…',
  'Confirm when you want the mail server to use them after restart.': '確認您要讓郵件伺服器在重新啟動後使用這些帳戶。', 'These accounts will be used after the mail server restarts.': '郵件伺服器重新啟動後將使用這些帳戶。', 'Restart the mail server to apply this change.': '請重新啟動郵件伺服器以套用此變更。', 'Refresh or review technical details.': '請重新整理或檢視技術詳細資料。', 'Open technical details below for recovery information.': '請開啟下方的技術詳細資料以取得復原資訊。', 'Fix the earlier settings before importing them.': '匯入前請先修正先前的設定。',
  'Type the account nickname': '輸入帳戶暱稱', 'Cancel': '取消', 'Review the latest settings': '檢視最新設定', 'Settings changed elsewhere': '設定已在其他位置變更', 'Reload to review the current settings before trying again.': '請重新載入目前設定後再試一次。', 'Reload settings': '重新載入設定', 'Reloading…': '正在重新載入…', 'These settings changed in another window or process, so your action was not repeated. Review the current values before trying again.': '這些設定已在其他視窗或程序中變更，因此未重複執行您的操作。請檢視目前值後再試一次。', 'Got it': '知道了',
  'Account name': '帳戶名稱', 'Account version': '帳戶版本', 'Settings version': '設定版本', 'Settings source': '設定來源', 'Safety settings version': '安全性設定版本', 'Active settings source': '使用中的設定來源', 'Changed setting': '已變更的設定', 'Previous settings': '先前的設定', 'New account settings': '新的帳戶設定', 'Updated elsewhere': '已在其他位置更新',
  'The request failed. Try again.': '要求失敗。請再試一次。', 'Failed to fetch': '網路要求失敗。請再試一次。', 'Something went wrong. Try again.': '發生問題。請再試一次。', 'Enable at least one account before using these settings.': '使用這些設定前，請至少啟用一個帳戶。', 'Setup needs attention. Review the account settings and try again.': '設定需要注意。請檢視帳戶設定後再試一次。', 'Password storage unavailable.': '密碼儲存空間無法使用。',
  'Account storage is unavailable. Reopen the app and review Setup details.': '帳戶儲存空間無法使用。請重新開啟應用程式並檢視「設定詳細資料」。', 'Account storage is not ready. Return to setup status and prepare it before continuing.': '帳戶儲存空間尚未準備好。請返回設定狀態並先準備好再繼續。', 'The app could not complete that action. Try again.': '應用程式無法完成該操作。請再試一次。', 'Some entered values are invalid. Review the form and try again.': '部分輸入值無效。請檢視表單後再試一次。', 'This local session has ended. Close the page and reopen the app.': '本機工作階段已結束。請關閉頁面並重新開啟應用程式。',
}

const translateGrantList = (value: string): string => value
  .replace(/\bRead\b/g, '讀取')
  .replace(/\bdraft\b/g, '草稿')
  .replace(/\borganize\b/g, '整理')
  .replace(/\bdelete\b/g, '刪除')
  .replace(/\bsend\b/g, '寄信')
  .replace(/\bappend\b/g, '附加')
  .replace(/, /g, '、')

const dynamicTranslations: Array<[RegExp, (match: RegExpMatchArray) => string]> = [
  [/^Global permissions: (.+)\.$/, (m) => `全域權限：${translateGrantList(m[1] ?? '')}。`],
  [/^More (incoming|outgoing) mail options$/, (m) => `更多${m[1] === 'incoming' ? '收信' : '寄信'}郵件選項`],
  [/^Effective permissions: (.+)\.$/, (m) => `有效權限：${translateGrantList(m[1] ?? '')}。`],
  [/^Account settings version: (\d+); safety settings version: (\d+)$/, (m) => `帳戶設定版本：${m[1]}；安全性設定版本：${m[2]}`],
  [/^Permission source: (Inherited from global policy|Account override \(replaces global grants\))\.$/, (m) => `權限來源：${m[1] === 'Inherited from global policy' ? '繼承自全域原則' : '帳戶覆寫（取代全域權限）'}。`],
  [/^Read \+ (.+)$/, (m) => `讀取 + ${translateGrantList(m[1] ?? '')}`],
  [/^Edit (.+)$/, (m) => `編輯 ${m[1]}`], [/^Remove (.+)\? Type the account nickname (.+) to confirm\.$/, (m) => `要移除 ${m[1]} 嗎？請輸入帳戶暱稱 ${m[2]} 以確認。`],
  [/^Remove the (IMAP|SMTP) password from (.+)\? This connection will stop working\.$/, (m) => `要從 ${m[2]} 移除 ${m[1]} 密碼嗎？此連線將停止運作。`],
  [/^Cleanup removed (\d+) item\(s\); (\d+) still need attention\.$/, (m) => `已清理 ${m[1]} 個項目；仍有 ${m[2]} 個需要注意。`], [/^Cleanup complete\. (\d+) item\(s\) removed\.$/, (m) => `清理完成。已移除 ${m[1]} 個項目。`],
  [/^(.+) (enabled|paused)\.$/, (m) => `${m[1]} 已${m[2] === 'enabled' ? '啟用' : '暫停'}。`], [/^(.+) was removed\.$/, (m) => `已移除 ${m[1]}。`], [/^(.+) was removed; old password data still requires cleanup\.$/, (m) => `已移除 ${m[1]}；舊密碼資料仍需清理。`],
  [/^(\d+) old password (copy|copies) could not be removed earlier\. Cleanup never removes the password currently in use\.$/, (m) => `先前無法移除 ${m[1]} 份舊密碼資料。清理作業絕不會移除目前使用中的密碼。`],
  [/^Remove tag (\d+)(?:: (.+))?$/, (m) => `移除標籤 ${m[1]}${m[2] ? `：${m[2]}` : ''}`], [/^Tag (\d+) (name|IMAP keyword|description)$/, (m) => `標籤 ${m[1]}${m[2] === 'name' ? '名稱' : m[2] === 'description' ? '說明' : ' IMAP 關鍵字'}`],
  [/^Imported (\d+) account\(s\); (\d+) password\(s\) still need attention\.$/, (m) => `已匯入 ${m[1]} 個帳戶；仍有 ${m[2]} 個密碼需要注意。`], [/^Import complete\. (\d+) account\(s\) added\. Restart the mail server to use the new settings\.$/, (m) => `匯入完成。已新增 ${m[1]} 個帳戶。請重新啟動郵件伺服器以使用新設定。`], [/^Imported (\d+) supported account\(s\)\. Previous settings remain in use because some account types need review\.$/, (m) => `已匯入 ${m[1]} 個支援的帳戶。由於部分帳戶類型需要檢視，仍會使用先前的設定。`],
  [/^(.+) password saved\.$/, (m) => `${m[1]} 密碼已儲存。`], [/^(.+) password saved\. An old password copy still needs cleanup from the accounts page\.$/, (m) => `${m[1]} 密碼已儲存。帳戶頁面仍有一份舊密碼需要清理。`], [/^(.+) password removed\.$/, (m) => `${m[1]} 密碼已移除。`],
  [/^The selected account storage changed(?: while accounts were loading|)\.? (.*)$/, (m) => `選取的帳戶儲存空間已變更${m[1] ? `。${m[1]}` : '。'}`],
  [/^(\d+) accounts? ready to import$/, (m) => `${m[1]} 個帳戶已準備匯入`],
  [/^(\d+) enabled accounts? in use\.$/, (m) => `目前使用中有 ${m[1]} 個已啟用帳戶。`],
  [/^(IMAP|POP3|SMTP): (Password missing|Ready|Cleanup needed)$/, (m) => `${m[1]}：${m[2] === 'Password missing' ? '缺少密碼' : m[2] === 'Ready' ? '就緒' : '需要清理'}`],
  [/^Remove (recipient|sender pattern) item (\d+)(?:: (.+))?$/, (m) => `移除${m[1] === 'recipient' ? '收件者' : '寄件者模式'}項目 ${m[2]}${m[3] ? `：${m[3]}` : ''}`],
  [/^(.+) needs complete (incoming mail|outgoing mail) settings and a saved password\.$/, (m) => `${m[1]} 的${m[2] === 'incoming mail' ? '收信郵件' : '寄信郵件'}設定不完整，且尚未儲存密碼。`],
  [/^(.+)'s (incoming mail|outgoing mail) password is unavailable\. Save it again\.$/, (m) => `${m[1]} 的${m[2] === 'incoming mail' ? '收信郵件' : '寄信郵件'}密碼無法使用。請重新儲存。`],
]

function translateDynamic(value: string): string {
  for (const [pattern, render] of dynamicTranslations) {
    const match = value.match(pattern)
    if (match) return render(match)
  }
  return value
}

export function translate(value: string, language: Language): string {
  if (language === 'zh-TW') return translations[value] ?? translateDynamic(value)
  const original = Object.entries(translations).find(([, translated]) => translated === value)?.[0]
  return original ?? value
}

const originalText = new WeakMap<Text, { source: string; rendered: string }>()
const originalAttributes = new WeakMap<HTMLElement, Record<string, { source: string; rendered: string }>>()

function translateTextNode(value: string, language: Language): string {
  const leading = value.match(/^\s*/)?.[0] ?? ''
  const trailing = value.match(/\s*$/)?.[0] ?? ''
  const content = value.slice(leading.length, value.length - trailing.length)
  if (content === '.' && language === 'zh-TW') return `${leading}。${trailing}`
  return content ? `${leading}${translate(content, language)}${trailing}` : value
}

export function translateDocument(language: Language): void {
  if (typeof document === 'undefined') return
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  let node: Node | null
  while ((node = walker.nextNode())) nodes.push(node as Text)
  for (const text of nodes) {
    const current = text.textContent ?? ''
    const previous = originalText.get(text)
    const source = previous && current === previous.rendered ? previous.source : current
    const translated = translateTextNode(source, language)
    originalText.set(text, { source, rendered: translated })
    if (translated !== current) text.textContent = translated
  }
  document.querySelectorAll<HTMLElement>('[aria-label], [title], [placeholder]').forEach((element) => {
    const saved = originalAttributes.get(element) ?? {}
    for (const attribute of ['aria-label', 'title', 'placeholder']) {
      const current = element.getAttribute(attribute)
      if (!current) continue
      const previous = saved[attribute]
      const source = previous && current === previous.rendered ? previous.source : current
      const translated = translate(source, language)
      saved[attribute] = { source, rendered: translated }
      if (translated !== current) element.setAttribute(attribute, translated)
    }
    originalAttributes.set(element, saved)
  })
}

export function useLanguage(): [Language, (language: Language) => void] {
  const [language, setLanguage] = useState<Language>(readLanguage)
  const changeLanguage = useCallback((next: Language) => { saveLanguage(next); setLanguage(next) }, [])
  useEffect(() => {
    translateDocument(language)
    const observer = new MutationObserver(() => translateDocument(language))
    observer.observe(document.body, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [language])
  return [language, changeLanguage]
}
