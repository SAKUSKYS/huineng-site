import { randomBytes } from 'node:crypto';
import { lstatSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const limits = { name: 50, company: 100, phone: 40, email: 254, type: 60, msg: 2000 };
const categories = new Set([
  '电气监控后台开发', 'software-demo', '配电房监控改造', '数据采集网关 / 规约对接',
  '园区分户计量与结算', '光伏电站监控', '储能电站监控', '系统集成与接口开发', '其他 / 尚不确定',
]);
const phonePattern = /^\+?([0-9 ()（）.-]+?)(?:\s*(?:#|x|ext\.?|转|分机)\s*[0-9]+)?$/i;

function validate(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
      !Object.keys(data).length || Object.keys(data).some(key => !Object.hasOwn(limits, key))) {
    return { field: '', error: '请检查表单内容。' };
  }
  const row = {};
  for (const [field, limit] of Object.entries(limits)) {
    const raw = Object.hasOwn(data, field) ? data[field] : '';
    if (typeof raw !== 'string') return { field, error: '请填写文本。' };
    const value = raw.trim();
    // 与原站一致，按 Unicode 码点计数，允许完整的扩展汉字，拒绝孤立代理项。
    if ([...value].length > limit || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\ud800-\udfff]/u.test(value)) {
      return { field, error: '请使用不超过 ' + limit + ' 字的有效文本。' };
    }
    if (field !== 'msg' && /[\n\r\t]/.test(value)) return { field, error: '请使用单行文本。' };
    row[field] = value;
  }
  if (!row.name) return { field: 'name', error: '请填写称呼。' };
  const phone = phonePattern.exec(row.phone);
  const wechat = /^[A-Za-z][A-Za-z0-9_-]{4,}$/.test(row.phone);
  if (!wechat && (!phone || phone[1].replace(/\D/g, '').length < 5)) {
    return { field: 'phone', error: '请填写有效的电话或微信号。' };
  }
  if (row.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(row.email)) {
    return { field: 'email', error: '请检查邮箱格式。' };
  }
  if (!categories.has(row.type)) return { field: 'type', error: '请选择需求类型。' };
  return { row };
}

function save(db, row) {
  const now = Math.floor(Date.now() / 1000);
  const values = [row.name, row.company, row.phone, row.email, row.type, row.msg];
  const duplicate = db.prepare(
    'SELECT id FROM inquiries WHERE created >= ? AND name=? AND company=? AND ' +
    'phone=? AND email=? AND category=? AND message=? LIMIT 1'
  ).get(now - 300, ...values);
  if (duplicate) return { status: 200, body: { ok: true, id: duplicate.id } };
  const { count } = db.prepare(
    'SELECT count(*) AS count FROM inquiries WHERE created >= ? AND phone=?'
  ).get(now - 600, row.phone);
  if (count >= 5) return { status: 429, body: { error: '提交频繁，请稍后再试。' } };

  const date = new Date(now * 1000).toISOString().slice(2, 10).replaceAll('-', '');
  const id = 'HN-' + date + '-' + randomBytes(5).toString('hex').toUpperCase();
  db.prepare(
    'INSERT INTO inquiries (id, created, name, company, phone, email, category, message) ' +
    'VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(id, now, ...values);
  return { status: 201, body: { ok: true, id } };
}

export function createInbox(dbPath, { readOnly = false } = {}) {
  if (!readOnly) mkdirSync(dirname(dbPath), { recursive: true, mode: 0o700 });
  const file = lstatSync(dbPath, { throwIfNoEntry: false });
  if (file && !file.isFile()) throw new Error('留言库必须是普通文件。');
  const db = new DatabaseSync(dbPath, { readOnly, timeout: 3000 });
  try {
    if (!readOnly) db.exec(
      'CREATE TABLE IF NOT EXISTS inquiries (' +
      'id TEXT PRIMARY KEY, created INTEGER NOT NULL, name TEXT NOT NULL, company TEXT NOT NULL, ' +
      'phone TEXT NOT NULL, email TEXT NOT NULL, category TEXT NOT NULL, message TEXT NOT NULL, ' +
      'handled INTEGER NOT NULL DEFAULT 0);' +
      'CREATE INDEX IF NOT EXISTS inquiry_created ON inquiries(created);'
    );
  } catch (error) {
    db.close();
    throw error;
  }

  return {
    submit(data) {
      const { row, field, error } = validate(data);
      if (error) return { status: 400, body: { field, error } };
      try {
        // 多个服务进程也须将查重、限频和写入作为同一个事务执行。
        db.exec('BEGIN IMMEDIATE');
        const result = save(db, row);
        db.exec('COMMIT');
        return result;
      } catch {
        if (db.isTransaction) db.exec('ROLLBACK');
        return { status: 503, body: { error: '留言暂时无法保存，请稍后重试。' } };
      }
    },
    list({ search = '', pending = false } = {}) {
      return db.prepare(
        'SELECT id, created, name, company, category, handled FROM inquiries ' +
        'WHERE (handled=0 OR ?=0) AND instr(lower(name||company||phone||email||category||message||id||' +
        "CASE category WHEN 'software-demo' THEN '申请软件演示' ELSE '' END),lower(?))>0 " +
        'ORDER BY created DESC, rowid DESC LIMIT 500'
      ).all(Number(pending), search.trim());
    },
    page(search, pending, requested) {
      const where = " FROM inquiries WHERE (handled=0 OR ?=0) AND instr(lower(name||company||phone||email||category||message||id||" +
        "CASE category WHEN 'software-demo' THEN '申请软件演示' ELSE '' END),lower(?))>0";
      const args = [Number(pending),search];
      const {total} = db.prepare('SELECT count(*) AS total'+where).get(...args);
      const pageSize = 20;
      const page = Math.min(requested, Math.max(1,Math.ceil(total/pageSize)));
      const items = db.prepare('SELECT id,created,name,company,category,handled'+where+
        ' ORDER BY created DESC,rowid DESC LIMIT ? OFFSET ?').all(...args,pageSize,(page-1)*pageSize);
      return {total,pageSize,page,items};
    },
    summary(start) {
      const {pending} = db.prepare('SELECT count(*) AS pending FROM inquiries WHERE handled=0').get();
      const daily = db.prepare("SELECT date(created,'unixepoch','+8 hours') AS day,count(*) AS leads FROM inquiries WHERE created>=? GROUP BY day").all(start);
      return {pending,daily};
    },
    get(id) {
      return db.prepare('SELECT * FROM inquiries WHERE id=?').get(id);
    },
    setHandled(id, handled) {
      return db.prepare('UPDATE inquiries SET handled=? WHERE id=?').run(Number(handled), id).changes === 1;
    },
    close() {
      db.close();
    },
  };
}
