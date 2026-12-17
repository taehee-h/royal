#!/usr/bin/env node
// CRM 개발 일정.xlsx → data.js 변환 스크립트 (외부 패키지 없이 Node.js 내장 모듈만 사용)
// 사용법: node scripts/build-data.js "<엑셀 파일 경로>"
// 첫 번째 시트의 1행을 머리글로 읽고, '할 일'이 비어 있는 행은 건너뜁니다.

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const src = process.argv[2];
if (!src) {
  console.error('사용법: node scripts/build-data.js "<엑셀 파일 경로>"');
  process.exit(1);
}

// --- xlsx(zip) 읽기 ---
function readZip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('xlsx(zip) 형식이 아닙니다.');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const files = {};
  for (let n = 0; n < count; n++) {
    const method = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    const lStart = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const data = buf.subarray(lStart, lStart + csize);
    files[name] = () => (method === 0 ? data : zlib.inflateRawSync(data)).toString('utf8');
    p += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}

const decode = (s) => s
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&amp;/g, '&');

const files = readZip(fs.readFileSync(src));
const shared = files['xl/sharedStrings.xml']
  ? [...files['xl/sharedStrings.xml']().matchAll(/<si>([\s\S]*?)<\/si>/g)]
      .map((m) => [...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((x) => decode(x[1])).join(''))
  : [];
const sheetName = Object.keys(files).filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort()[0];
const sheet = files[sheetName]();

const colIndex = (ref) => ref.replace(/\d+/g, '').split('').reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1;
const rows = [];
for (const r of sheet.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
  const row = [];
  for (const c of r[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const ref = (c[1].match(/r="([A-Z]+\d+)"/) || [])[1];
    if (!ref) continue;
    const type = (c[1].match(/t="(\w+)"/) || [])[1];
    const v = ((c[2] || '').match(/<v>([\s\S]*?)<\/v>/) || [])[1];
    const inline = [...(c[2] || '').matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((x) => x[1]).join('');
    let val = type === 's' ? shared[+v] : type === 'inlineStr' ? decode(inline) : v != null ? decode(v) : '';
    row[colIndex(ref)] = val;
  }
  rows.push(row);
}

const header = (rows.shift() || []).map((h) => (h || '').trim());
const col = (name) => header.indexOf(name);
const need = ['할 일', '우선순위', '소유자', '상태', '시작일', '종료일', '주요 기록', '메모'];
for (const n of need.slice(0, 6)) if (col(n) < 0) throw new Error(`머리글 '${n}' 열을 찾지 못했습니다.`);

const toDate = (v) => {
  if (v == null || String(v).trim() === '') return '';
  const s = String(v).trim();
  if (/^\d+(\.\d+)?$/.test(s)) return new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 864e5).toISOString().slice(0, 10);
  const m = s.match(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
  return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : s;
};
const clean = (v) => String(v ?? '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean).join(' / ');
const get = (row, name) => (col(name) < 0 ? '' : row[col(name)]);

const tasks = rows
  .filter((row) => clean(get(row, '할 일')))
  .map((row, i) => ({
    no: i + 1,
    task: clean(get(row, '할 일')),
    priority: clean(get(row, '우선순위')),
    owner: clean(get(row, '소유자')),
    status: clean(get(row, '상태')),
    start: toDate(get(row, '시작일')),
    end: toDate(get(row, '종료일')),
    record: clean(get(row, '주요 기록')),
    memo: clean(get(row, '메모')),
  }));

const out = {
  source: path.basename(src),
  generatedAt: new Date().toISOString(),
  tasks,
};
const target = path.join(__dirname, '..', 'data.js');
fs.writeFileSync(target,
  '// 자동 생성 파일입니다. 직접 고치지 말고 scripts/build-data.js 로 다시 만드세요.\n' +
  'window.CRM_DATA = ' + JSON.stringify(out, null, 2) + ';\n');
console.log(`${tasks.length}건을 ${path.relative(process.cwd(), target)} 에 저장했습니다.`);
