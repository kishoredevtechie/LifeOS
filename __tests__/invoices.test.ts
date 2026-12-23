import {
  draft,
  linesOf,
  validate,
  warrantyEnd,
  warrantyText,
  newProduct,
  type Block,
} from '../src/invoices/model';

const page = (...rows: string[]): Block[] =>
  rows.map((text, index) => ({ x: 0, y: index * 20, h: 10, text }));
function parse(...lines: string[]) {
  return draft({
    id: 'test',
    name: 'invoice.pdf',
    bytes: 800,
    ext: 'pdf',
    pages: [page(...lines)],
  });
}

test('groups out-of-order cells into the correct rows', () => {
  expect(
    linesOf([
      { x: 140, y: 101, h: 12, text: '2' },
      { x: 10, y: 100, h: 12, text: 'Cable' },
      { x: 160, y: 102, h: 14, text: '980.00' },
      { x: 10, y: 118, h: 11, text: 'Next row' },
    ]),
  ).toEqual(['Cable  2  980.00', 'Next row']);
});
test('separates the seller from a heading and handles independent warranties', () => {
  const invoice = parse(
    'Pine & Pixel  TAX INVOICE',
    'Invoice No: PP-2048',
    'Purchase date: 15 Dec 2026',
    'Product  Qty  Amount',
    'Studio headphones  1  8,490.00',
    'Warranty: 12 months',
    'USB-C cable  2  980.00',
    'Total  INR 9,470.00',
  );
  expect(invoice).toMatchObject({
    seller: 'Pine & Pixel',
    number: 'PP-2048',
    currency: 'INR',
    date: '2026-12-15',
    items: [
      {
        name: 'Studio headphones',
        quantity: '1',
        price: '8490.00',
        warranty: 'yes',
        months: '12',
      },
      {
        name: 'USB-C cable',
        quantity: '2',
        price: '980.00',
        warranty: 'unknown',
      },
    ],
  });
  expect(validate(invoice)).toBe('');
});
test('labelled receipts retain model numbers and an explicit absence of coverage', () => {
  const invoice = parse(
    'Seller: Bright Electronics',
    'Date: 30/05/2026',
    'Product: Phone 15',
    'Quantity: 2',
    'Price: ₹1,20,000',
    'No warranty',
  );
  expect(invoice.items).toMatchObject([
    { name: 'Phone 15', price: '120000', quantity: '2', warranty: 'none' },
  ]);
  expect(invoice.date).toBe('2026-05-30');
});
test('extracts an inline term and ignores tax and delivery charges', () => {
  const invoice = parse(
    'Sold by: Pine',
    'Description Qty Rate Amount',
    'Keyboard  2  500.00  1000.00',
    'Monitor 1 year warranty  1  5,000.00',
    'Delivery  25.00',
    'CGST  500.00',
  );
  expect(invoice.items).toMatchObject([
    { name: 'Keyboard', quantity: '2', price: '1000.00' },
    { name: 'Monitor', quantity: '1', warranty: 'yes', months: '12' },
  ]);
});
test('ambiguous dates are not filled in using the due date', () => {
  expect(parse('Invoice date: 03/04/2026', 'Due date: 2026-05-02').date).toBe(
    '',
  );
  expect(parse('Date: 2026-02-29').date).toBe('');
  expect(parse('Purchase date: Jan 31, 2026').date).toBe('2026-01-31');
});
test('supports manual entry when no text is found', () => {
  const blank = parse();
  expect(blank.items).toEqual([newProduct()]);
  expect(validate(blank)).toContain('product name');
});
test('validates edited quantities, amounts, warranty dates and duration', () => {
  const invoice = parse('Date: 2024-03-15', 'Product: Phone');
  for (const patch of [
    { quantity: '0' },
    { price: '12.3.4' },
    { months: '-3' },
    { expiry: '2024-02-29' },
    { expiry: '2024-02-30' },
  ]) {
    expect(
      validate({
        ...invoice,
        items: [{ ...invoice.items[0], warranty: 'yes', ...patch }],
      }),
    ).not.toBe('');
  }
});
test('calendar estimates clamp to month-end and a printed date takes precedence', () => {
  const product = { ...newProduct(), warranty: 'yes' as const, months: '12' };
  expect(warrantyEnd(product, '2024-02-29')).toBe('2025-02-28');
  expect(warrantyEnd({ ...product, months: '1' }, '2024-01-31')).toBe(
    '2024-02-29',
  );
  expect(warrantyEnd({ ...product, expiry: '2024-11-30' }, '2024-02-29')).toBe(
    '2024-11-30',
  );
  expect(warrantyText(product, '2024-02-29', new Date(2025, 2, 1))).toContain(
    'Expired',
  );
  expect(warrantyText(newProduct(), '2024-02-29')).toBe('Warranty unknown');
});
test('handles products on later pages and decimal commas', () => {
  const invoice = draft({
    id: 'pages',
    name: 'receipt.pdf',
    ext: 'pdf',
    bytes: 10000,
    pages: [
      page(
        'Seller: Pixel',
        'Invoice #349',
        'Product  Qty  Amount',
        'Cable  2  EUR 10,75',
      ),
      page(
        'Description  Qty  Total',
        'Camera  1  1,800.00',
        'Warranty expires 2027-01-31',
        'Total  1,810.75',
      ),
    ],
  });
  expect(invoice.pageCount).toBe(2);
  expect(invoice.items).toMatchObject([
    { name: 'Cable', price: '10.75', quantity: '2', warranty: 'unknown' },
    {
      name: 'Camera',
      price: '1800.00',
      quantity: '1',
      warranty: 'yes',
      expiry: '2027-01-31',
    },
  ]);
});
