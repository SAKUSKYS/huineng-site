import { createHash } from 'node:crypto'
import { readFileSync, statSync } from 'node:fs'

// Load an operator-pinned file at startup. Never resolve a path from a request.
export function loadAndroidRelease({ file, version, sha256 } = {}) {
  if (!file && !version && !sha256) return null
  if (!file || !/^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(version || '') ||
      !/^[a-f0-9]{64}$/i.test(sha256 || '') || !/\.apk$/i.test(file)) {
    throw new Error('请同时配置 Android 安装包路径、版本号和 SHA-256。')
  }
  const stat = statSync(file)
  if (!stat.isFile() || stat.size < 4 || stat.size > 128 * 1024 * 1024) {
    throw new Error('Android 安装包大小不符合要求。')
  }
  const bytes = readFileSync(file)
  const digest = createHash('sha256').update(bytes).digest('hex')
  if (bytes.readUInt32LE(0) !== 0x04034b50 || digest !== sha256.toLowerCase()) {
    throw new Error('Android 安装包格式或 SHA-256 校验失败。')
  }
  const url = '/downloads/huineng-' + version + '-' + digest.slice(0, 12) + '.apk'
  return { bytes, info: { available: true, version, size: bytes.length, sha256: digest, url } }
}
