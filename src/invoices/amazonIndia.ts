import type { Block } from './model';

// An order PDF can contain separate tax invoices for the goods and the
// marketplace fee, in either order. Only the goods table has HSN product rows.
export function amazonIndia(page: Block[]) {
  const cells = [...page].sort((a, b) => a.y - b.y || a.x - b.x);
  const order = cells.find(c => /order date/i.test(c.text));
  if (
    !order ||
    !cells.some(c =>
      /amazon(?:\.?in\b|\s+(?:seller|retail)\b)/i.test(c.text),
    ) ||
    !cells.some(c => /invoice number/i.test(c.text))
  )
    return;

  const unit = cells.find(c => c.y > order.y && /^\|?unit\b/i.test(c.text));
  if (!unit) return;
  const codes = cells.filter(
    c => c.y > unit.y && /^[|J]?HSN\s*[:-]?\s*\d+/i.test(c.text),
  );
  if (!codes.length) return;
  const items = [];
  const column = unit.x - unit.h;
  // The column labels may span two lines.
  let top = unit.y;
  for (const cell of cells) {
    if (cell.y >= codes[0].y) break;
    if (cell.y > top && /^(?:\|?amount\b|price$|description$)/i.test(cell.text))
      top = cell.y;
  }
  for (const code of codes) {
    // The amount columns are centred vertically beside a wrapped description.
    // Joining cells by printed line alone splits a product into unrelated rows.
    const row = cells.filter(c => c.y > top && c.y < code.y);
    top = code.y;
    const left = row.filter(c => c.x < column);
    const shipping = left.find(c => /^shipping charges/i.test(c.text));
    const start = shipping ? shipping.y + shipping.h / 2 : -Infinity;
    const name = left
      .filter(c => c.y > start && !/^(?:no[l.]?|\d+)$/i.test(c.text))
      .map(c => c.text.replace(/^\|(?=\w)/, ''))
      .join(' ')
      .replace(/^\d+[.)]?\s+/, '')
      .split(/\bB[0O][A-Z0-9]{8}\b/i)[0]
      .replace(/\|\s*$/, '')
      .replace(/\s*\|\s*/g, ' | ')
      .trim();
    if (!name) continue;

    // PDFKit can return a single run of numbers. PDFBox typically returns
    // separate cells. Read the final tax-inclusive amount in either case.
    const amounts = row
      .filter(c => c.y > start && c.x >= column && /\d|GST/i.test(c.text))
      .sort((a, b) => a.x - b.x)
      .map(c => c.text)
      .join(' ');
    const quantity = amounts.match(
      /(?:^|\s)(\d+)\s+₹?[\d,]+\.\d{2}\s+\d+(?:\.\d+)?%/,
    )?.[1];
    const price = amounts.match(
      /GST\s+₹?[\d,]+\.\d{2}\s+₹?([\d,]+\.\d{2})$/i,
    )?.[1];
    items.push({ name, quantity: quantity ?? '1', price });
  }
  if (!items.length) return;

  // The signed seller line is separate from the buyer's billing column.
  const signed = cells.find(c => /^For .+:$/i.test(c.text));
  const sold = cells.find(c => /^sold by\s*:?\s*$/i.test(c.text));
  const below =
    sold &&
    cells.find(c => c.y > sold.y + sold.h && Math.abs(c.x - sold.x) < sold.h);
  const seller = signed?.text.slice(4, -1).trim() ?? below?.text ?? '';
  return { page, seller, items };
}
