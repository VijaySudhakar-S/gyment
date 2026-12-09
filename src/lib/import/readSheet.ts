/**
 * Read the first sheet of an .xlsx or .csv file in the browser — no library, no upload.
 * .xlsx is a zip of XML files; we unzip with the browser's built-in DecompressionStream.
 * Returns rows of cell text (dates from Excel come back as YYYY-MM-DD).
 */

export type Sheet = string[][];

export async function readSheet(file: File): Promise<Sheet> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.csv') || name.endsWith('.txt')) return parseCsv(await file.text());
  if (name.endsWith('.xlsx')) return readXlsx(await file.arrayBuffer());
  if (name.endsWith('.xls')) throw new Error('This is an old Excel file (.xls). In Excel choose File → Save As → “Excel Workbook (.xlsx)” or “CSV”, then upload again.');
  throw new Error('Upload an Excel (.xlsx) or CSV file.');
}

/* ───────── CSV ───────── */

export function parseCsv(text: string): Sheet {
  const t = text.replace(/^﻿/, '');
  const delim = (t.split('\n')[0].match(/;/g)?.length ?? 0) > (t.split('\n')[0].match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows: Sheet = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) {
      if (c === '"' && t[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return clean(rows);
}

/* ───────── XLSX ───────── */

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream('deflate-raw');
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function unzip(buf: ArrayBuffer): Promise<Map<string, Uint8Array>> {
  const v = new DataView(buf);
  const bytes = new Uint8Array(buf);
  // end of central directory
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) {
    if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('This file is not a valid Excel file.');
  const count = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  const files = new Map<string, Uint8Array>();
  const dec = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const method = v.getUint16(p + 10, true);
    const csize = v.getUint32(p + 20, true);
    const nlen = v.getUint16(p + 28, true);
    const xlen = v.getUint16(p + 30, true);
    const clen = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const fname = dec.decode(bytes.subarray(p + 46, p + 46 + nlen));
    p += 46 + nlen + xlen + clen;
    if (!/^xl\/(sharedStrings\.xml|workbook\.xml|_rels\/workbook\.xml\.rels|worksheets\/sheet\d+\.xml|styles\.xml)$/.test(fname)) continue;
    const lnlen = v.getUint16(local + 26, true);
    const lxlen = v.getUint16(local + 28, true);
    const start = local + 30 + lnlen + lxlen;
    const raw = bytes.subarray(start, start + csize);
    files.set(fname, method === 0 ? raw : await inflate(raw));
  }
  return files;
}

const xml = (b?: Uint8Array) => (b ? new DOMParser().parseFromString(new TextDecoder().decode(b), 'application/xml') : null);
const colIndex = (ref: string) => {
  const letters = ref.replace(/\d+/g, '');
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
};
const excelDate = (serial: number) => {
  const d = new Date(Date.UTC(1899, 11, 30) + Math.round(serial * 86_400_000));
  return d.toISOString().slice(0, 10);
};

async function readXlsx(buf: ArrayBuffer): Promise<Sheet> {
  if (typeof DecompressionStream === 'undefined') throw new Error('Your browser can’t open Excel files. Save the sheet as CSV and upload that.');
  const files = await unzip(buf);

  // first sheet in workbook order
  let sheetPath = 'xl/worksheets/sheet1.xml';
  const wb = xml(files.get('xl/workbook.xml'));
  const rels = xml(files.get('xl/_rels/workbook.xml.rels'));
  const firstSheet = wb?.getElementsByTagName('sheet')[0];
  const rid = firstSheet?.getAttribute('r:id') ?? firstSheet?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
  if (rid && rels) {
    for (const r of Array.from(rels.getElementsByTagName('Relationship'))) {
      if (r.getAttribute('Id') === rid) {
        const t = (r.getAttribute('Target') ?? '').replace(/^\/?xl\//, '').replace(/^\//, '');
        sheetPath = `xl/${t}`;
      }
    }
  }

  const shared: string[] = [];
  const ss = xml(files.get('xl/sharedStrings.xml'));
  if (ss) for (const si of Array.from(ss.getElementsByTagName('si'))) shared.push(Array.from(si.getElementsByTagName('t')).map((t) => t.textContent ?? '').join(''));

  // which style ids are dates
  const dateStyles = new Set<number>();
  const st = xml(files.get('xl/styles.xml'));
  if (st) {
    const custom = new Map<number, string>();
    for (const f of Array.from(st.getElementsByTagName('numFmt'))) custom.set(Number(f.getAttribute('numFmtId')), f.getAttribute('formatCode') ?? '');
    const xfs = st.getElementsByTagName('cellXfs')[0];
    if (xfs) Array.from(xfs.getElementsByTagName('xf')).forEach((xf, i) => {
      const id = Number(xf.getAttribute('numFmtId'));
      const code = custom.get(id) ?? '';
      if ((id >= 14 && id <= 22) || (id >= 45 && id <= 47) || /[dy]/i.test(code.replace(/\[[^\]]*\]|"[^"]*"/g, ''))) dateStyles.add(i);
    });
  }

  const sheet = xml(files.get(sheetPath));
  if (!sheet) throw new Error('Could not find a sheet in this file.');
  const rows: Sheet = [];
  for (const r of Array.from(sheet.getElementsByTagName('row'))) {
    const out: string[] = [];
    for (const c of Array.from(r.getElementsByTagName('c'))) {
      const ref = c.getAttribute('r') ?? '';
      const t = c.getAttribute('t');
      const s = Number(c.getAttribute('s') ?? -1);
      const vEl = c.getElementsByTagName('v')[0];
      let val = vEl?.textContent ?? '';
      if (t === 's') val = shared[Number(val)] ?? '';
      else if (t === 'inlineStr') val = Array.from(c.getElementsByTagName('t')).map((x) => x.textContent ?? '').join('');
      else if (t !== 'str' && t !== 'b' && val && dateStyles.has(s) && Number.isFinite(Number(val))) val = excelDate(Number(val));
      out[ref ? colIndex(ref) : out.length] = val;
    }
    rows[Number(r.getAttribute('r') ?? rows.length + 1) - 1] = Array.from(out, (x) => x ?? '');
  }
  return clean(Array.from(rows, (x) => x ?? []));
}

function clean(rows: Sheet): Sheet {
  const trimmed = rows.map((r) => r.map((c) => String(c ?? '').trim()));
  // drop fully empty rows
  return trimmed.filter((r) => r.some((c) => c !== ''));
}

/* ───────── dates & matching helpers ───────── */

/** Understands 2026-12-06, 06/12/2026, 6-12-26, 06.12.2026, 6 Dec 2026 (Indian day-first). */
export function toIsoDate(v: string): string | null {
  const s = v.trim();
  if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return fmt(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})$/);
  if (m) {
    const y = +m[3] < 100 ? 2000 + +m[3] : +m[3];
    return fmt(y, +m[2], +m[1]);
  }
  m = s.match(/^(\d{1,2})[\s\-]([A-Za-z]{3,})[\s\-,]*(\d{2,4})$/);
  if (m) {
    const mi = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(m[2].slice(0, 3).toLowerCase());
    if (mi >= 0) return fmt(+m[3] < 100 ? 2000 + +m[3] : +m[3], mi + 1, +m[1]);
  }
  if (/^\d{5}$/.test(s)) return excelDate(Number(s));
  return null;
}
const fmt = (y: number, mo: number, d: number) => {
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
};

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
