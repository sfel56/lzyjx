const API_URL = 'https://api.xiaoyu17love.top/API/lzy1.php'
const API_KEY = '69352d027d924c4023e246d5bf1b4fb9901699ca56a7c11f9bd1493227228ab7'

const form = document.getElementById('parse-form')
const urlInput = document.getElementById('url')
const pwdInput = document.getElementById('pwd')
const submitBtn = document.getElementById('submit-btn')
const btnLabel = submitBtn.querySelector('.btn-label')
const spinner = submitBtn.querySelector('.spinner')
const errorBox = document.getElementById('error-box')
const resultEl = document.getElementById('result')
const fileNameEl = document.getElementById('file-name')
const fileMetaEl = document.getElementById('file-meta')
const dlUrlEl = document.getElementById('dl-url')
const copyBtn = document.getElementById('copy-btn')
const openBtn = document.getElementById('open-btn')
const toastEl = document.getElementById('toast')

let lastDownloadUrl = ''

const SHARE_URL_RE = /https?:\/\/\S+/i
const DOMAIN_URL_RE = /[\w-]+(?:\.[\w-]+)+\/\S*/i
const PWD_RE = /(?:密码|提取码|访问码|验证码|pwd|code|password)\s*[:：]?\s*([a-zA-Z0-9_\-]{1,32})/i

function extractShared(raw) {
  const text = raw.trim()
  if (!text) return { url: '', pwd: '' }

  const urlMatch = text.match(SHARE_URL_RE) || text.match(DOMAIN_URL_RE)
  const url = urlMatch ? urlMatch[0].replace(/[),)\]。，]+$/, '') : ''

  let pwd = ''
  const pwdMatch = text.match(PWD_RE)
  if (pwdMatch) {
    pwd = pwdMatch[1]
  } else if (url) {
    const rest = text.replace(SHARE_URL_RE, '').replace(DOMAIN_URL_RE, '').trim()
    const tail = rest.match(/\b([a-zA-Z0-9]{2,16})\b/)
    if (tail) pwd = tail[1]
  }

  return { url, pwd }
}

function autoDetect() {
  const { url, pwd } = extractShared(urlInput.value)
  if (!url || url === urlInput.value.trim()) return
  urlInput.value = url
  if (pwd && !pwdInput.value) {
    pwdInput.value = pwd
    showToast('已自动识别链接与提取码')
  } else if (pwd) {
    showToast('已自动识别链接')
  }
}

urlInput.addEventListener('input', autoDetect)

function showToast(message, type = 'ok') {
  toastEl.textContent = message
  toastEl.className = `toast ${type}`
  toastEl.hidden = false
  clearTimeout(showToast._t)
  showToast._t = setTimeout(() => {
    toastEl.hidden = true
  }, 2600)
}

function showError(message) {
  errorBox.textContent = message
  errorBox.hidden = false
}

function hideError() {
  errorBox.hidden = true
}

function setLoading(loading) {
  submitBtn.disabled = loading
  spinner.hidden = !loading
  btnLabel.textContent = loading ? '解析中…' : '开始解析'
}

function normalizeUrl(raw) {
  let url = raw.trim()
  if (!url) return ''
  if (!/^https?:\/\//i.test(url)) {
    url = 'https://' + url
  }
  return url
}

function extractLink(text) {
  if (!text) return ''
  const trimmed = text.trim()
  if (/^https?:\/\/\S+$/i.test(trimmed)) return trimmed
  try {
    const parsed = JSON.parse(text)
    if (typeof parsed === 'string') return extractLink(parsed)
    if (parsed && typeof parsed === 'object') {
      const candidates = ['url', 'data', 'link', 'downurl', 'download', 'downloadUrl', 'href']
      for (const key of candidates) {
        if (typeof parsed[key] === 'string' && parsed[key].includes('http')) {
          return extractLink(parsed[key])
        }
      }
      for (const value of Object.values(parsed)) {
        if (typeof value === 'string' && value.includes('http')) {
          return extractLink(value)
        }
      }
    }
  } catch {
    /* 非 JSON，按文本处理 */
  }
  return ''
}

function extractFileName(data) {
  try {
    const parsed = typeof data === 'string' ? JSON.parse(data) : data
    if (parsed && typeof parsed === 'object') {
      const candidates = ['name', 'filename', 'file_name', 'title', 'fname']
      for (const key of candidates) {
        if (typeof parsed[key] === 'string' && parsed[key]) return parsed[key]
      }
    }
  } catch {
    /* ignore */
  }
  return '文件'
}

function buildUrl(endpoint, params) {
  const url = new URL(endpoint)
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      url.searchParams.set(k, v)
    }
  })
  return url.toString()
}

async function parseLink() {
  hideError()
  const url = normalizeUrl(urlInput.value)
  const pwd = pwdInput.value.trim()

  if (!url) {
    showError('请先填写蓝奏云分享链接')
    urlInput.focus()
    return
  }

  const params = {
    apikey: API_KEY,
    url,
    pwd,
    type: 'json'
  }

  setLoading(true)
  resultEl.hidden = true
  lastDownloadUrl = ''

  try {
    let resp
    try {
      resp = await fetch(buildUrl(API_URL, params), { method: 'GET' })
    } catch {
      // 直连失败时尝试本地代理（开发环境 vite proxy 指向 /API/lzy1.php）
      resp = await fetch(buildUrl('/API/lzy1.php', params), { method: 'GET' })
    }

    const text = await resp.text()
    let data
    try {
      data = JSON.parse(text)
    } catch {
      data = { code: 500, msg: '服务器返回异常，请稍后重试', data: text }
    }

    if (data.code !== 200) {
      const msg = data.msg || data.tips || '解析失败'
      showError(`解析失败（${data.code}）：${msg}`)
      return
    }

    const link = extractLink(typeof data.data === 'string' ? data.data : JSON.stringify(data.data))
    if (!link) {
      showError('解析成功但未获取到下载链接，请确认链接与提取码是否正确')
      return
    }

    lastDownloadUrl = link
    fileNameEl.textContent = extractFileName(data.data) || '文件'
    const size =
      typeof data.data === 'object' && data.data
        ? data.data.size || data.data.fsize || ''
        : ''
    fileMetaEl.textContent = size ? `文件大小：${size}` : '已获取直链'
    dlUrlEl.textContent = link
    resultEl.hidden = false
  } catch (err) {
    showError('网络请求失败，请检查网络后重试')
  } finally {
    setLoading(false)
  }
}

async function copyUrl() {
  if (!lastDownloadUrl) return
  try {
    await navigator.clipboard.writeText(lastDownloadUrl)
    showToast('链接已复制')
  } catch {
    // 降级方案
    const ta = document.createElement('textarea')
    ta.value = lastDownloadUrl
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    document.body.removeChild(ta)
    showToast('链接已复制')
  }
}

form.addEventListener('submit', (e) => {
  e.preventDefault()
  parseLink()
})

copyBtn.addEventListener('click', copyUrl)

openBtn.addEventListener('click', () => {
  if (lastDownloadUrl) {
    window.open(lastDownloadUrl, '_blank')
  }
})

// 预填示例链接（可选，帮助演示）
// urlInput.value = ''
