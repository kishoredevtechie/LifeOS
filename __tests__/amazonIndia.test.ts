import {
  draft,
  validate,
  warrantyEnd,
  type Block,
} from '../src/invoices/model';

const cell = (x: number, y: number, text: string): Block => ({
  x,
  y,
  text,
  h: 6,
});
const header = [
  cell(10, 10, 'Amazon.in'),
  cell(10, 25, 'Sold By :'),
  cell(280, 25, 'Billing Address :'),
  cell(10, 38, 'Juniper Audio'),
  cell(280, 38, 'Example Customer'),
  cell(10, 65, 'Order Date: 06.02.2025'),
  cell(230, 65, 'Invoice Number : TEST-401'),
  cell(230, 79, 'Invoice Date : 07.02.2025'),
  cell(200, 100, 'Unit'),
  cell(30, 105, 'Description'),
  cell(200, 110, 'Price'),
  cell(275, 105, 'Qty'),
  cell(420, 100, 'Total'),
  cell(420, 110, 'Amount'),
];
const fee = [
  cell(10, 10, 'Amazon.in'),
  cell(10, 20, 'Invoice Number : MKT-100'),
  cell(10, 30, 'Order Date: 06.02.2025'),
  cell(10, 40, 'Description  Qty  Amount'),
  cell(10, 50, '1 Marketplace Fees  1  ₹3.00'),
];
const wrapped = [
  cell(15, 120, '1'),
  cell(30, 120, 'Portable radio | FM'),
  cell(30, 132, 'with clock | 2 Years Warranty'),
  cell(30, 144, '(Navy) | B012345678 ('),
  cell(30, 156, 'CODE-42 )'),
  cell(30, 168, 'HSN:12345678'),
  cell(200, 140, '₹600.00'),
  cell(240, 140, '-₹200.00'),
  cell(277, 140, '2'),
  cell(300, 140, '₹1,000.00'),
  cell(340, 140, '18%'),
  cell(360, 140, 'IGST'),
  cell(380, 140, '₹180.00'),
  cell(420, 140, '₹1,180.00'),
];
const shipping = [
  cell(30, 180, 'Shipping Charges'),
  cell(200, 180, '₹30.00 18% IGST ₹5.40 ₹35.40'),
];
const combined = [
  cell(15, 198, '2 Travel clock'),
  cell(30, 210, '| B098765432 (SKU)'),
  cell(200, 205, '₹450.00 1 ₹450.00 18% IGST ₹81.00 ₹531.00'),
  cell(30, 222, 'HSN:87654321'),
];

function parse(...pages: Block[][]) {
  return draft({ id: 'demo', name: 'demo.pdf', ext: 'pdf', bytes: 800, pages });
}

test('starts on the goods page and keeps the warranty with its product', () => {
  const goods = [
    ...header,
    ...wrapped,
    ...shipping,
    cell(10, 192, 'TOTAL: ₹185.40 ₹1,215.40'),
    cell(240, 212, 'For Juniper Audio:'),
  ];
  const invoice = parse(fee, goods.reverse());
  expect(invoice).toMatchObject({
    pageCount: 2,
    previewPage: 1,
    number: 'TEST-401',
    seller: 'Juniper Audio',
    currency: 'INR',
    date: '2025-02-07',
    items: [
      {
        name: 'Portable radio | FM with clock | 2 Years Warranty (Navy)',
        price: '1180.00',
        quantity: '2',
        warranty: 'yes',
        months: '24',
      },
    ],
  });
  expect(warrantyEnd(invoice.items[0], invoice.date)).toBe('2027-02-07');
  expect(validate(invoice)).toBe('');
});

test('uses the seller column, ignores payment and fee pages and leaves coverage unknown', () => {
  const invoice = parse(
    [...header, ...combined],
    [cell(20, 80, 'Payment Transaction ID: TEST  600.00')],
    fee,
  );
  expect(invoice).toMatchObject({
    seller: 'Juniper Audio',
    number: 'TEST-401',
    pageCount: 3,
    previewPage: 0,
    items: [{ name: 'Travel clock', price: '531.00', warranty: 'unknown' }],
  });
});

test('separates two HSN rows even with an intervening shipping line', () => {
  const invoice = parse([...header, ...wrapped, ...shipping, ...combined]);
  expect(invoice.items).toMatchObject([
    { quantity: '2', price: '1180.00', months: '24' },
    {
      name: 'Travel clock',
      quantity: '1',
      price: '531.00',
      warranty: 'unknown',
    },
  ]);
});

test('a missing line total is never filled from the tax, HSN or fee', () => {
  const incomplete = wrapped.filter(c => c.x !== 420);
  expect(parse([...header, ...incomplete], fee).items).toMatchObject([
    { price: '' },
  ]);
});
