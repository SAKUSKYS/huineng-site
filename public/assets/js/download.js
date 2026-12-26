async function showAndroidDownload() {
  const status = document.getElementById('android-status')
  try {
    const response = await fetch('/api/downloads/android', { cache: 'no-store' })
    if (!response.ok) throw new Error('metadata')
    const info = await response.json()
    if (!info.available) {
      status.textContent = 'Android 版内测中'
      return
    }
    if (!/^\/downloads\/huineng-\d+\.\d+\.\d+-[0-9a-f]{12}\.apk$/.test(info.url)) throw new Error('path')
    const size = info.size < 1048576 ? Math.ceil(info.size / 1024) + ' KB' : (info.size / 1048576).toFixed(1) + ' MB'
    status.textContent = 'Android ' + info.version + '　·　' + size
    const link = document.getElementById('android-apk')
    link.href = info.url
    link.hidden = false
    document.getElementById('android-hash').textContent = info.sha256
    document.getElementById('check-apk').hidden = false
    document.getElementById('app-contact').hidden = true
  } catch {
    status.textContent = '暂时无法获取版本信息，请稍后重试。'
  }
}
showAndroidDownload()
