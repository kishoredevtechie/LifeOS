export type Attachment = {
  id: string;
  name: string;
  ext: 'pdf' | 'jpg';
  bytes: number;
  pageCount: number;
};
export type Product = {
  name: string;
  warranty: 'unknown' | 'yes' | 'none';
  months: string;
  expiry: string;
};
export type Invoice = Attachment & {
  created: number;
  date: string;
  items: Product[];
  previewPage?: number;
};

export function newProduct(): Product {
  return { name: '', warranty: 'unknown', months: '', expiry: '' };
}

export function draft({
  id,
  name,
  ext,
  bytes,
  pageCount,
}: Attachment): Invoice {
  return {
    id,
    name,
    ext,
    bytes,
    pageCount,
    created: Date.now(),
    date: '',
    items: [newProduct()],
  };
}

// Read older purchases without carrying extracted fields into future saves.
export function purchase({
  id,
  name,
  ext,
  bytes,
  pageCount,
  created,
  date,
  items,
  previewPage,
}: Invoice): Invoice {
  return {
    id,
    name,
    ext,
    bytes,
    pageCount,
    created,
    date,
    previewPage,
    items: items.map(({ name: productName, warranty, months, expiry }) => ({
      name: productName.trim(),
      warranty,
      months,
      expiry,
    })),
  };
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
  for (const [i, item] of invoice.items.entries()) {
    const prefix = 'Product ' + (i + 1) + ' — ';
    if (!item.name.trim()) return prefix + 'Enter a product name.';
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
