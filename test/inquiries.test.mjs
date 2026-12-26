import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { createInbox } from '../lib/inquiries.mjs';

const form = { name: ' 陈先生 ', phone: '+86 (0577) 12345678 转 12', type: 'software-demo' };

function tempPath(t) {
  const directory = mkdtempSync(join(tmpdir(), 'huineng-test-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  return join(directory, 'data', 'inquiries.sqlite3');
}

test('表单白名单、电话与微信、扩展汉字、单行字段和需求类型', t => {
  const box = createInbox(':memory:');
  t.after(() => box.close());
  for (const [data, field] of [
    [null, ''], [[], ''], [{}, ''], [{ ...form, website: 'spam' }, ''],
    [{ ...form, name: ' ' }, 'name'], [{ ...form, name: '𠮷'.repeat(51) }, 'name'],
    [{ ...form, msg: '文'.repeat(2001) }, 'msg'], [{ ...form, msg: '\ud800' }, 'msg'],
    [{ ...form, company: null }, 'company'], [{ ...form, name: '甲\n乙' }, 'name'],
    [{ ...form, phone: '1234 转 9999' }, 'phone'], [{ ...form, email: 'a@b' }, 'email'],
    [{ ...form, type: '申请软件演示' }, 'type'], [{ ...form, msg: 'a\x1bb' }, 'msg'],
  ]) {
    const result = box.submit(data);
    assert.equal(result.status, 400);
    assert.equal(result.body.field, field);
  }
  assert.equal(box.list().length, 0);
  const result = box.submit({
    ...form, name: '𠮷'.repeat(50), phone: 'wx_01', msg: '甲\n' + '电'.repeat(1998),
    type: '数据采集网关 / 规约对接',
  });
  assert.equal(result.status, 201);
  assert.equal(box.get(result.body.id).name, '𠮷'.repeat(50));
});

test('同一电话按时间窗查重和限频，回执使用 UTC 日期，重启后仍可查询', t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 0, 1, 23) });
  const path = tempPath(t);
  const first = createInbox(path);
  const { status, body } = first.submit(form);
  first.close();
  assert.equal(status, 201);
  assert.match(body.id, /^HN-260101-[0-9A-F]{10}$/);
  const box = createInbox(path);
  try {
    assert.equal(box.get(body.id).name, '陈先生');
    for (let i = 1; i < 5; i++) assert.equal(box.submit({ ...form, msg: String(i) }).status, 201);
    t.mock.timers.tick(300_000);
    assert.deepEqual(box.submit({ ...form, name: '陈先生' }), { status: 200, body });
    t.mock.timers.tick(1000);
    assert.equal(box.submit(form).status, 429);
    assert.equal(box.submit({ ...form, phone: '12345' }).status, 201);
    t.mock.timers.tick(299_000);
    assert.equal(box.submit(form).status, 429);
    t.mock.timers.tick(1000);
    assert.equal(box.submit(form).status, 201);
    assert.equal(box.list().length, 7);
  } finally {
    box.close();
  }
});

test('本地命令在空目录不建库，支持搜索、详情、跟进及恢复', t => {
  const path = tempPath(t);
  function cli(...args) {
    const result = spawnSync(process.execPath, [join(import.meta.dirname, '..', 'inbox.mjs'), ...args], {
      env: { ...process.env, DATA_DIR: dirname(path) }, encoding: 'utf8',
    });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  }
  assert.match(cli(), /当前无留言/);
  assert.equal(existsSync(path), false);
  const box = createInbox(path);
  const { id } = box.submit({ ...form, msg: '现场演示' }).body;
  box.close();
  const pending = () => cli('list', '--pending', '--search', '申请软件演示');
  const list = pending();
  assert.ok(list.includes(id));
  assert.ok(!list.includes(form.phone));
  const detail = cli('show', id);
  assert.ok(detail.includes(form.phone));
  assert.match(detail, /现场演示/);
  cli('done', id);
  assert.ok(!pending().includes(id));
  cli('reopen', id);
  assert.ok(pending().includes(id));
});
