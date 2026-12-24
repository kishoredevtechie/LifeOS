import {
  draft,
  purchase,
  validate,
  warrantyText,
  warrantyEnd,
  newProduct,
} from '../src/invoices/model';

const file = {
  id: 'abc',
  name: 'photo.jpg',
  ext: 'jpg' as const,
  bytes: 1200,
  pageCount: 1,
};
test('new attachments use empty manual fields regardless of text in the file', () => {
  const input = {
    ...file,
    pages: [[{ text: 'Address Street 1' }]],
    seller: 'Shop',
  };
  const record = draft(input);
  expect(record).toEqual({
    ...file,
    created: expect.any(Number),
    date: '',
    items: [newProduct()],
  });
  expect(validate(record)).toContain('product name');
});
test('older records retain file links and product warranties without copying extra data', () => {
  const product = {
    ...newProduct(),
    name: 'Watch',
    warranty: 'yes' as const,
    months: '12',
  };
  const current = {
    ...draft(file),
    date: '2025-03-10',
    items: [product],
    previewPage: 0,
  };
  const old = {
    ...current,
    seller: 'Store',
    number: 'INV',
    currency: 'INR',
    items: [{ ...product, quantity: '2', price: '400' }],
  };
  expect(purchase(old)).toEqual(current);
});
test('validates dates and warranty input', () => {
  const record = {
    ...draft(file),
    date: '2024-02-29',
    items: [
      {
        ...newProduct(),
        name: 'Watch',
        warranty: 'yes' as const,
        months: '12',
      },
    ],
  };
  expect(validate(record)).toBe('');
  expect(validate({ ...record, date: '2023-02-29' })).toContain(
    'purchase date',
  );
  for (const patch of [
    { months: '0' },
    { months: '-1' },
    { expiry: '2024-02-30' },
    { expiry: '2023-01-01' },
  ])
    expect(
      validate({ ...record, items: [{ ...record.items[0], ...patch }] }),
    ).not.toBe('');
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
