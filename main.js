var API_URL = 'https://api.xiaoyu17.cn/API/lzy1.php'
var API_KEY = '69352d027d924c4023e246d5bf1b4fb9901699ca56a7c11f9bd1493227228ab7'
var THEME_KEY = 'lzyjx-theme'

var form = document.getElementById('parse-form')
var urlInput = document.getElementById('url')
var pwdInput = document.getElementById('pwd')
var submitBtn = document.getElementById('submit-btn')
var btnLabel = submitBtn.querySelector('.btn-label')
var spinner = submitBtn.querySelector('.spinner')
var statusEl = document.getElementById('status')
var errorBox = document.getElementById('error-box')
var resultEl = document.getElementById('result')
var fileNameEl = document.getElementById('file-name')
var fileMetaEl = document.getElementById('file-meta')
var dlUrlEl = document.getElementById('dl-url')
var copyBtn = document.getElementById('copy-btn')
var openBtn = document.getElementById('open-btn')
var toastEl = document.getElementById('toast')
var themeBtn = document.getElementById('theme-btn')

var lastDownloadUrl = ''
var parsing = false

function isLightTheme() {
  return (' ' + document.body.className + ' ').indexOf(' light ') >= 0
}
function applyTheme(light) {
  document.body.className = light ? 'light' : ''
  try { localStorage.setItem(THEME_KEY, light ? 'light' : 'dark') } catch (e) {}
}
themeBtn.addEventListener('click', function () { applyTheme(!isLightTheme()) })

var SHARE_URL_RE = /https?:\/\/\S+/i
var DOMAIN_URL_RE = /[\w-]+(?:\.[\w-]+)+\/\S*/i
var PWD_RE = /(?:密码|提取码|访问码|验证码|pwd|code|password)\s*[:：]?\s*([a-zA-Z0-9_\-]{1,32})/i

function extractShared(raw) {
  var text = raw.replace(/^\s+|\s+$/g, '')
  if (!text) return { url: '', pwd: '' }
  var urlMatch = text.match(SHARE_URL_RE) || text.match(DOMAIN_URL_RE)
  var url = urlMatch ? urlMatch[0].replace(/[),)\]。，]+$/, '') : ''
  var pwd = ''
  var pwdMatch = text.match(PWD_RE)
  if (pwdMatch) {
    pwd = pwdMatch[1]
  } else if (url) {
    var rest = text.replace(SHARE_URL_RE, '').replace(DOMAIN_URL_RE, '').replace(/^\s+|\s+$/g, '')
    var tail = rest.match(/\b([a-zA-Z0-9]{2,16})\b/)
    if (tail) pwd = tail[1]
  }
  return { url: url, pwd: pwd }
}

function autoDetect() {
  var found = extractShared(urlInput.value)
  if (!found.url || found.url === urlInput.value.replace(/^\s+|\s+$/g, '')) return
  urlInput.value = found.url
  if (found.pwd && !pwdInput.value) {
    pwdInput.value = found.pwd
    showToast('已自动识别链接与提取码')
  } else if (found.pwd) {
    showToast('已自动识别链接')
  }
}
urlInput.addEventListener('input', autoDetect)

var toastTimer = null
function showToast(message, type) {
  toastEl.textContent = message
  toastEl.className = 'toast ' + (type || 'ok')
  toastEl.hidden = false
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(function () { toastEl.hidden = true }, 2600)
}

function setStatus(text, cls) {
  if (!text) { statusEl.hidden = true; return }
  statusEl.textContent = text
  statusEl.className = 'status' + (cls ? ' ' + cls : '')
  statusEl.hidden = false
}
function showError(message) {
  errorBox.textContent = message
  errorBox.hidden = false
}
function hideError() { errorBox.hidden = true }
function setLoading(loading) {
  submitBtn.disabled = loading
  spinner.hidden = !loading
  btnLabel.textContent = loading ? '解析中…' : '开始解析'
}
function normalizeUrl(raw) {
  var url = raw.replace(/^\s+|\s+$/g, '')
  if (!url) return ''
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url
  return url
}
function extractLink(text) {
  if (!text) return ''
  var trimmed = text.replace(/^\s+|\s+$/g, '')
  if (/^https?:\/\/\S+$/i.test(trimmed)) return trimmed
  var parsed
  try { parsed = JSON.parse(text) } catch (e) { return '' }
  if (typeof parsed === 'string') return extractLink(parsed)
  if (parsed && typeof parsed === 'object') {
    var candidates = ['url', 'data', 'link', 'downurl', 'download', 'downloadUrl', 'href']
    var i, key, value
    for (i = 0; i < candidates.length; i++) {
      key = candidates[i]
      if (typeof parsed[key] === 'string' && parsed[key].indexOf('http') >= 0) {
        return extractLink(parsed[key])
      }
    }
    for (key in parsed) {
      if (Object.prototype.hasOwnProperty.call(parsed, key)) {
        value = parsed[key]
        if (typeof value === 'string' && value.indexOf('http') >= 0) {
          return extractLink(value)
        }
      }
    }
  }
  return ''
}
function extractFileName(data) {
  var parsed = data
  try { if (typeof data === 'string') parsed = JSON.parse(data) } catch (e) { return '文件' }
  if (parsed && typeof parsed === 'object') {
    var candidates = ['name', 'filename', 'file_name', 'title', 'fname']
    for (var i = 0; i < candidates.length; i++) {
      var v = parsed[candidates[i]]
      if (typeof v === 'string' && v) return v
    }
  }
  return '文件'
}
function buildUrl(endpoint, params) {
  var parts = []
  for (var k in params) {
    if (Object.prototype.hasOwnProperty.call(params, k)) {
      var v = params[k]
      if (v !== undefined && v !== null && v !== '') {
        parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(v))
      }
    }
  }
  return endpoint + '?' + parts.join('&')
}

function parseLink() {
  if (parsing) return
  hideError()
  var url = normalizeUrl(urlInput.value)
  var pwd = pwdInput.value.replace(/^\s+|\s+$/g, '')
  if (!url) {
    setStatus('请先填写蓝奏云分享链接', 'err')
    showError('请先填写蓝奏云分享链接')
    urlInput.focus()
    return
  }
  parsing = true
  setLoading(true)
  resultEl.hidden = true
  lastDownloadUrl = ''
  setStatus('正在解析，请稍候…')
  var startAt = new Date().getTime()
  var done = false
  function finish() {
    if (done) return false
    done = true
    parsing = false
    setLoading(false)
    return true
  }
  var xhr = new XMLHttpRequest()
  xhr.open('GET', buildUrl(API_URL, { apikey: API_KEY, url: url, pwd: pwd, type: 'json' }), true)
  xhr.timeout = 20000
  xhr.onreadystatechange = function () {
    if (xhr.readyState !== 4) return
    if (!finish()) return
    if (xhr.status < 200 || xhr.status >= 300) {
      setStatus('解析失败：HTTP ' + xhr.status, 'err')
      showError('解析失败（HTTP ' + xhr.status + '），请稍后重试')
      return
    }
    var data
    try { data = JSON.parse(xhr.responseText) } catch (e) {
      setStatus('解析失败：服务器返回异常', 'err')
      showError('服务器返回异常，请稍后重试')
      return
    }
    if (data.code !== 200) {
      var msg = data.msg || data.tips || '解析失败'
      setStatus('解析失败：' + msg, 'err')
      showError('解析失败（' + data.code + '）：' + msg)
      return
    }
    var link = extractLink(typeof data.data === 'string' ? data.data : JSON.stringify(data.data))
    if (!link) {
      setStatus('未获取到下载链接', 'err')
      showError('解析成功但未获取到下载链接，请确认链接与提取码是否正确')
      return
    }
    lastDownloadUrl = link
    fileNameEl.textContent = extractFileName(data.data) || '文件'
    var size = (typeof data.data === 'object' && data.data)
      ? (data.data.size || data.data.fsize || '') : ''
    fileMetaEl.textContent = size ? ('文件大小：' + size) : '已获取直链'
    dlUrlEl.textContent = link
    resultEl.hidden = false
    var secs = ((new Date().getTime() - startAt) / 1000).toFixed(1)
    setStatus('解析成功 · 用时 ' + secs + ' 秒', 'ok')
  }
  xhr.ontimeout = function () {
    if (!finish()) return
    setStatus('解析超时，请重试', 'err')
    showError('请求超时（20 秒），请检查网络后重试')
  }
  xhr.onerror = function () {
    if (!finish()) return
    setStatus('网络请求失败', 'err')
    showError('网络请求失败，请检查网络后重试')
  }
  try { xhr.send() } catch (e) {
    if (finish()) {
      setStatus('网络请求失败', 'err')
      showError('网络请求失败，请检查网络后重试')
    }
  }
}

function copyUrl() {
  if (!lastDownloadUrl) return
  var ta = document.createElement('textarea')
  ta.value = lastDownloadUrl
  ta.style.position = 'fixed'
  ta.style.opacity = '0'
  document.body.appendChild(ta)
  ta.select()
  var ok = false
  try { ok = document.execCommand('copy') } catch (e) { ok = false }
  document.body.removeChild(ta)
  if (ok) {
    showToast('链接已复制')
  } else {
    showToast('复制失败，请长按链接手动复制', 'err')
    setStatus('复制失败，请长按上方链接手动复制', 'err')
  }
}

form.addEventListener('submit', function (e) {
  if (e.preventDefault) e.preventDefault()
  parseLink()
})
copyBtn.addEventListener('click', copyUrl)
openBtn.addEventListener('click', function () {
  if (lastDownloadUrl) window.open(lastDownloadUrl, '_blank')
})
