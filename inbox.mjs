import { lstatSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { createInbox } from './lib/inquiries.mjs';

const usage = [
  'node inbox.mjs [list] [--pending] [--search 关键词]   查看最近 500 条匹配的留言',
  'node inbox.mjs show 编号                            查看联系方式和需求描述',
  'node inbox.mjs done 编号                            标记已跟进',
  'node inbox.mjs reopen 编号                          恢复待跟进',
].join('\n');

function summary(row) {
  const time = new Date(row.created * 1000).toLocaleString('zh-CN', { hour12: false });
  const category = row.category === 'software-demo' ? '申请软件演示' : row.category;
  return [row.id, row.handled ? '已跟进' : '待跟进', time, row.name, row.company, category]
    .filter(Boolean).join('　');
}

// 留言来自公开表单，避免在终端中执行控制序列或改变文本方向。
function display(text) {
  console.log(text.replace(/\r\n?/g, '\n').replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, ''));
}

function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      pending: { type: 'boolean' },
      search: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) return console.log(usage);
  const [action = 'list', id] = positionals;
  if (action === 'list' ? positionals.length > 1 :
      !['show', 'done', 'reopen'].includes(action) || positionals.length !== 2 ||
      !/^HN-\d{6}-[A-F0-9]{10}$/.test(id) || values.pending || values.search !== undefined) {
    process.exitCode = 2;
    return console.error(usage);
  }

  const path = resolve(process.env.DATA_DIR || join(import.meta.dirname, 'data'), 'inquiries.sqlite3');
  if (!lstatSync(path, { throwIfNoEntry: false })) {
    if (action !== 'list') process.exitCode = 1;
    return console.log('当前无留言。');
  }
  const inbox = createInbox(path, { readOnly: action === 'list' || action === 'show' });
  try {
    if (action === 'list') {
      const rows = inbox.list(values);
      for (const row of rows) display(summary(row));
      return console.log(rows.length ? '显示 ' + rows.length + ' 条留言。' : '暂无符合条件的留言。');
    }
    if (action === 'show') {
      const row = inbox.get(id);
      if (row) {
        display(summary(row));
        display('电话 / 微信　' + row.phone + '　　邮箱　' + (row.email || '未填写'));
        return display('\n' + (row.message || '未填写需求描述'));
      }
    } else if (inbox.setHandled(id, action === 'done')) {
      return console.log(id, action === 'done' ? '已标记为已跟进。' : '已恢复为待跟进。');
    }
    process.exitCode = 1;
    console.error('未找到此编号的留言。');
  } finally {
    inbox.close();
  }
}

try {
  main();
} catch (error) {
  const invalid = error.code?.startsWith('ERR_PARSE_ARGS');
  process.exitCode = invalid ? 2 : 1;
  console.error(invalid ? usage : '无法访问留言库，请检查 DATA_DIR、文件权限和数据库状态。');
}
