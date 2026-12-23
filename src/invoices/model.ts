import { amazonIndia } from './amazonIndia';

export type Block = { text: string; x: number; y: number; h: number };
export type DocumentFile = {
  id: string;
  name: string;
  ext: 'pdf' | 'jpg';
  bytes: number;
};
export type Scan = DocumentFile & { pages: Block[][] };
export type Product = {
  name: string;
  price: string;
  quantity: string;
  warranty: 'unknown' | 'yes' | 'none';
  months: string;
  expiry: string;
};
export type Invoice = DocumentFile & {
  created: number;
  pageCount: number;
  previewPage?: number;
  seller: string;
  number: string;
  date: string;
  currency: string;
  items: Product[];
};

export function newProduct(): Product {
  return {
    name: '',
    price: '',
    quantity: '1',
    warranty: 'unknown',
    months: '',
    expiry: '',
  };
}

// OCR engines return separate blocks for cells in the same printed row.
export function linesOf(page: Block[]) {
  const rows: Block[][] = [];
  for (const cell of [...page].sort((a, b) => a.y - b.y)) {
    const row = rows[rows.length - 1];
    if (row && cell.y - row[0].y < Math.min(cell.h, row[0].h) * 0.55) {
      row.push(cell);
    } else {
      rows.push([cell]);
    }
  }
  return rows
    .map(row =>
      row
        .sort((a, b) => a.x - b.x)
        .map(c => c.text.trim())
        .join('  ')
        .trim(),
    )
    .filter(Boolean);
}

const iso = (year: number, month: number, day: number) =>
  [year, String(month).padStart(2, '0'), String(day).padStart(2, '0')].join(
    '-',
  );

export function validDate(text: string) {
  if (!/^\d{4}-\d\d-\d\d$/.test(text)) return false;
  const [y, m, d] = text.split('-').map(Number);
  return (
    y >= 1900 && m >= 1 && m <= 12 && d >= 1 && d <= new Date(y, m, 0).getDate()
  );
}

const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
function readDate(text: string, dayFirst = false) {
  const first = text.match(/\b(\d{4})[./-](\d{1,2})[./-](\d{1,2})\b/);
  const last = text.match(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{4})\b/);
  const named = text.match(
    /\b(\d{1,2})[\s-]+([a-z]{3})[a-z]*[\s,-]+(\d{4})\b/i,
  );
  const us = text.match(/\b([a-z]{3})[a-z]*[\s-]+(\d{1,2})[\s,-]+(\d{4})\b/i);
  let date = '';
  if (first) date = iso(+first[1], +first[2], +first[3]);
  else if (last) {
    const a = +last[1],
      b = +last[2];
    // Leave ambiguous day/month orders for manual entry.
    if (dayFirst || a > 12 || a === b) date = iso(+last[3], b, a);
    else if (b > 12) date = iso(+last[3], a, b);
  } else if (named)
    date = iso(
      +named[3],
      months.indexOf(named[2].toLowerCase()) + 1,
      +named[1],
    );
  else if (us)
    date = iso(+us[3], months.indexOf(us[1].toLowerCase()) + 1, +us[2]);
  return validDate(date) ? date : '';
}

export function warrantyEnd(product: Product, date: string) {
  if (product.warranty !== 'yes') return '';
  if (product.expiry) return validDate(product.expiry) ? product.expiry : '';
  if (
    !validDate(date) ||
    !/^[1-9]\d{0,3}$/.test(product.months) ||
    +product.months > 1200
  )
    return '';
  const [y, m, d] = date.split('-').map(Number);
  const end = new Date(y, m + Number(product.months), 0);
  return iso(end.getFullYear(), end.getMonth() + 1, Math.min(d, end.getDate()));
}

export function warrantyText(
  product: Product,
  date: string,
  today = new Date(),
) {
  if (product.warranty === 'none') return 'No warranty';
  if (product.warranty === 'unknown') return 'Warranty unknown';
  const end = warrantyEnd(product, date);
  if (!end)
    return product.months
      ? product.months + ' months of coverage'
      : 'Warranty listed';
  const past =
    end < iso(today.getFullYear(), today.getMonth() + 1, today.getDate());
  return (
    (past ? 'Expired ' : 'Expires ') +
    end +
    (product.expiry ? '' : ' (estimated)')
  );
}

export function validate(invoice: Invoice) {
  if (invoice.date && !validDate(invoice.date))
    return 'Enter the purchase date as YYYY-MM-DD.';
  if (invoice.currency && !/^[A-Z]{3}$/.test(invoice.currency))
    return 'Use a three-letter currency code such as INR.';
  for (const [i, item] of invoice.items.entries()) {
    const prefix = 'Product ' + (i + 1) + ' — ';
    if (!item.name.trim()) return prefix + 'Enter a product name.';
    if (!/^[1-9]\d{0,5}$/.test(item.quantity))
      return prefix + 'Enter a whole quantity above zero.';
    if (item.price && !/^\d{1,12}(\.\d{1,2})?$/.test(item.price))
      return prefix + 'Use a price such as 2499.50.';
    if (item.warranty === 'yes') {
      if (
        item.months &&
        (!/^[1-9]\d{0,3}$/.test(item.months) || +item.months > 1200)
      )
        return prefix + 'Enter the warranty length in whole months.';
      if (item.expiry && !validDate(item.expiry))
        return prefix + 'Enter the expiry as YYYY-MM-DD.';
      if (item.expiry && invoice.date && item.expiry < invoice.date)
        return prefix + 'Check the purchase and expiry dates.';
    }
  }
  return '';
}

function terms(text: string): Partial<Product> {
  if (
    /no warranty|without warranty|warranty\s*[:-]?\s*(?:none|no\b|not available)/i.test(
      text,
    )
  )
    return { warranty: 'none' };
  const duration = text.match(/\b(\d{1,3})[\s-]*(years?|yrs?|months?|mos?)\b/i);
  const expiry = /expir|until|valid (?:till|through)/i.test(text)
    ? readDate(text)
    : '';
  if (!duration && !expiry && !/warranty\s*:?\s*(?:yes|included)/i.test(text))
    return {};
  return {
    warranty: 'yes',
    months: duration
      ? String(+duration[1] * (/^y/i.test(duration[2]) ? 12 : 1))
      : '',
    expiry,
  };
}

const excluded =
  /^(?:(?:sub\s*|grand\s*|net\s*)?total|amount|balance|tax|[sci]?gst(?:in)?|vat|discount|shipping|payment|paid|qty|quantity|price|description|hsn|invoice|receipt|bill|purchase|date|seller|sold by|store|phone|tel|address|order|customer|serial|s\/n|page|round off|bank|delivery|subtotal|currency|www)\b/i;
const endPrice =
  /(?:\s+|[:=]\s*)(?:INR|RS\.?|USD|EUR|GBP|₹|\$|€|£)?\s*([\d,]+(?:\.\d{1,2})?)\s*$/i;
// Never turn a decimal comma into a hundredfold increase in the line total.
export function amount(s = '') {
  if (/^\d+,\d{0,2}$/.test(s)) return s.replace(',', '.');
  return /^\d{1,3}(?:,\d{2,3})*,\d{3}(?:\.\d{1,2})?$/.test(s)
    ? s.replace(/,/g, '')
    : s;
}
function products(lines: string[]) {
  const items: Product[] = [];
  let header = false;
  let lastItem = -1;
  let namedItem: Product | undefined;
  let globalTerms: Partial<Product> = {};
  let total = '';
  lines.forEach((line, index) => {
    const label = /^(?:item|product|description)(?: name)?\s*[:=-]\s*/i;
    const warranty = /\bwarrant(?:y|ies)\b/i.test(line);
    const inline =
      warranty && !/^warranty\b/i.test(line) && endPrice.test(line);
    if (warranty && !inline) {
      if (items.length && index === lastItem + 1)
        Object.assign(items[items.length - 1], terms(line));
      else globalTerms = terms(line);
      return;
    }
    if (/^(?:grand\s*)?total\b|^amount paid/i.test(line)) {
      total = amount(line.match(endPrice)?.[1]) || total;
      header = false;
      return;
    }
    if (
      /\b(item|product|description|particulars)\b.*\b(qty|quantity|price|amount|rate|total)\b/i.test(
        line,
      ) &&
      !endPrice.test(line)
    ) {
      header = true;
      return;
    }
    if (/^(?:qty|quantity)\b/i.test(line) && namedItem) {
      namedItem.quantity = line.match(/\d+/)?.[0] ?? '1';
      return;
    }
    if (/^(?:(?:unit|sale)\s+)?price\b/i.test(line) && namedItem) {
      namedItem.price = amount(line.match(endPrice)?.[1]);
      return;
    }
    if (excluded.test(line) && !label.test(line)) return;
    const clean = line.replace(label, '').replace(/^\d+[.)]\s+/, '');
    const money = clean.match(endPrice);
    const priced =
      money &&
      (header ||
        /[.₹$£€,]|INR|USD|EUR|GBP|Rs/i.test(money[0]) ||
        /\s{2}/.test(money[0]));
    if (!priced && !label.test(line)) return;
    let name = priced ? clean.slice(0, money.index).trim() : clean;
    if (inline) {
      name = name
        .replace(
          /\s+(?:\d+[ -]*(?:months?|years?)\s+)?warranty\s*[:-]?\s*(?:\d+[ -]*(?:months?|years?))?/i,
          ' ',
        )
        .trim();
    }
    // Prefer the line total when both unit and extended prices are printed.
    if (header) name = name.replace(/\s+(?:₹|\$)?[\d,]+\.\d{2}$/, '');
    const qty = name.match(/\s+(?:x\s*|qty\s*:?\s*)?(\d{1,4})(?:\s*x)?$/i);
    const hasQty =
      qty && (header || /x|qty/i.test(qty[0]) || qty[0].startsWith('  '));
    if (hasQty) name = name.slice(0, qty.index).trim();
    if (!/[a-z]/i.test(name)) return;
    const product = {
      ...newProduct(),
      ...(inline ? terms(line) : {}),
      name,
      price: priced ? amount(money[1]) : '',
      quantity: hasQty ? qty[1] : '1',
    };
    items.push(product);
    namedItem = label.test(line) ? product : undefined;
    lastItem = index;
  });
  if (items.length === 1 && items[0].warranty === 'unknown')
    Object.assign(items[0], globalTerms);
  if (!items.length)
    items.push({ ...newProduct(), price: total, ...globalTerms });
  return items;
}

export function draft(scan: Scan): Invoice {
  const { pages, ...file } = scan;
  const goods = pages.map(amazonIndia).filter(page => page !== undefined);
  const primary = goods[0];
  const lines = primary ? linesOf(primary.page) : pages.flatMap(linesOf);
  const text = lines.join('\n');
  const labelled = text.match(
    /^(?:sold by|seller|retailer|merchant|store(?: name)?)\s*[:-]?\s*([^\n]+)/im,
  );
  const first = lines
    .slice(0, 4)
    .find(
      l =>
        !excluded.test(l) &&
        !/^(?:cash memo|original|sales invoice|bill to|from)\b/i.test(l) &&
        /[a-z]{3}/i.test(l) &&
        !/\d{4}|[@₹$]/.test(l),
    );
  const number =
    text.match(
      /\b(?:invoice|bill|receipt)\s*(?:no\.?|number|id|#)\s*[:#-]?\s*([\w/-]+)/i,
    )?.[1] ?? '';
  const dates = lines.filter(
    l => !/\b(due|expir\w*|warranty|delivery)\b/i.test(l),
  );
  const dateLine =
    dates.find(l => /\b(?:purchase|invoice|bill)\s*date\b/i.test(l)) ??
    dates.find(l => /\bdate\b/i.test(l));
  const currency = /₹|\b(?:INR|Rs)\b/i.test(text)
    ? 'INR'
    : /€|\bEUR\b/i.test(text)
    ? 'EUR'
    : /£|\bGBP\b/i.test(text)
    ? 'GBP'
    : text.match(/\b(USD|CAD|AUD|AED|SGD)\b/i)?.[1].toUpperCase() ?? '';
  return {
    ...file,
    created: Date.now(),
    pageCount: pages.length,
    previewPage: primary ? pages.indexOf(primary.page) : 0,
    seller:
      primary?.seller ??
      (labelled?.[1] ?? first ?? '')
        .replace(/\s+(?:(?:tax|sales|retail)\s+)?invoice(?:\b.*)?$/i, '')
        .trim(),
    number,
    date: dateLine
      ? readDate(dateLine, !!primary)
      : dates.map(l => readDate(l)).find(Boolean) ?? '',
    currency: primary ? 'INR' : currency,
    items: primary
      ? goods.flatMap(g =>
          g.items.map(({ name, quantity, price }) => ({
            ...newProduct(),
            ...(/\bwarranty\b/i.test(name) ? terms(name) : {}),
            name,
            quantity,
            price: amount(price),
          })),
        )
      : products(lines),
  };
}
