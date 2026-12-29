import { randomBytes, createHash } from 'node:crypto'
import { writeFileSync, realpathSync } from 'node:fs'
import { resolve, dirname, basename, relative, isAbsolute, sep } from 'node:path'

const root = realpathSync(resolve(import.meta.dirname,'..'))
const arg = process.argv[2]
if (!arg || !isAbsolute(arg) || !arg.endsWith('.txt')) throw Error('请指定项目外的密钥文件绝对路径（.txt）。')
const target = resolve(realpathSync(dirname(arg)), basename(arg))
const path = relative(root, target)
if (!isAbsolute(path) && !path.startsWith('..' + sep)) throw Error('密钥文件应保存在官网项目之外。')
const key = randomBytes(48).toString('base64url')
const digest = createHash('sha256').update(key).digest('hex')
writeFileSync(target,key+'\n',{mode:0o600,flag:'wx'})
writeFileSync(target+'.sha256',digest+'\n',{mode:0o600,flag:'wx'})
console.log('已生成密钥及其校验文件。仅将 .sha256 文件部署为项目根目录的 admin-key.sha256，重启官网后生效。')
