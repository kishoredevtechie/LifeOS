import React from 'react';
import { Alert } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import App from '../App';
import { files } from '../src/invoices/files';
import type { Scan } from '../src/invoices/model';

jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../src/invoices/files', () => ({
  files: {
    library: jest.fn(),
    save: jest.fn(),
    importInvoice: jest.fn(),
    remove: jest.fn(),
  },
  samplePDF: () => '%PDF',
}));

const native = jest.mocked(files);
const scan: Scan = {
  id: 'synthetic',
  name: 'invoice.jpg',
  ext: 'jpg',
  bytes: 3800,
  pages: [
    ['Seller: Test Shop', 'Product: Charger', 'Price: INR 1299.00'].map(
      (text, i) => ({ text, x: 0, y: i * 12, h: 8 }),
    ),
  ],
};
let tree: ReactTestRenderer;
beforeEach(async () => {
  jest.clearAllMocks();
  // These tests exercise the app around the mocked native file and OCR bridge.
  jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Offline'));
  native.library.mockResolvedValue({ root: 'file:///local/', records: [] });
  await act(async () => {
    tree = create(<App />);
  });
});
afterEach(async () => {
  await act(async () => tree.unmount());
  const networkRequests = globalThis.fetch;
  jest.restoreAllMocks();
  expect(networkRequests).not.toHaveBeenCalled();
});
function screenText() {
  return JSON.stringify(tree.toJSON());
}
async function editProductName(value: string) {
  const input = tree.root.find(
    node =>
      node.props.accessibilityLabel === 'Product 1' &&
      typeof node.props.onChangeText === 'function',
  );
  await act(async () => input.props.onChangeText(value));
}
async function press(label: string) {
  const button = tree.root
    .findAll(
      node =>
        node.props.accessibilityRole === 'button' &&
        typeof node.props.onPress === 'function',
    )
    .find(
      node =>
        node.props.accessibilityLabel === label ||
        node.findAll(child => child.props.children === label).length > 0,
    );
  if (!button) throw new Error('Missing button ' + label);
  await act(async () => button.props.onPress());
}

test('a canceled selection returns to the manager without writing a record', async () => {
  native.importInvoice.mockResolvedValue(null);
  await press('Upload invoice');
  expect(native.importInvoice).toHaveBeenCalledWith('files', '');
  expect(screenText()).toContain('Upload invoice');
  expect(native.save).not.toHaveBeenCalled();
});
test('reviews a JPEG, edits and saves, then reopens the corrected product', async () => {
  native.importInvoice.mockResolvedValue(scan);
  await press('Photos');
  expect(screenText()).toContain('Review invoice');
  expect(screenText()).toContain('Charger');
  expect(native.save).not.toHaveBeenCalled();
  await press('Preview invoice');
  expect(screenText()).toContain('Invoice preview');
  await press('Close preview');
  await editProductName('Wall charger');
  await press('Add product');
  await press('Remove product 2');
  await press('Save purchase');
  expect(native.save).toHaveBeenCalledTimes(1);
  expect(JSON.parse(native.save.mock.calls[0][1])).toMatchObject({
    seller: 'Test Shop',
    items: [{ name: 'Wall charger', price: '1299.00', warranty: 'unknown' }],
  });
  expect(screenText()).toContain('My purchases');
  await press('Test Shop');
  expect(screenText()).toContain('Wall charger');
  expect(screenText()).toContain('Save changes');
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await press('Delete invoice');
  expect(native.remove).not.toHaveBeenCalled();
  await act(async () => {
    alert.mock.calls[0][2]
      ?.find(action => action.text === 'Delete')
      ?.onPress?.();
  });
  expect(native.remove).toHaveBeenCalledWith(scan.id);
  expect(screenText()).toContain('Try a sample invoice');
});
test('a saved purchase is searchable and editable after an offline restart', async () => {
  native.importInvoice.mockResolvedValue(scan);
  await press('Upload invoice');
  await press('Save purchase');
  const saved = native.save.mock.calls[0][1];
  await act(async () => tree.unmount());
  native.library.mockResolvedValueOnce({
    root: 'file:///local/',
    records: [saved],
  });
  await act(async () => {
    tree = create(<App />);
  });

  const search = tree.root.find(
    node =>
      node.props.accessibilityLabel === 'Search purchases' &&
      typeof node.props.onChangeText === 'function',
  );
  await act(async () => search.props.onChangeText('unrelated'));
  expect(screenText()).toContain('No matching purchases');
  await act(async () => search.props.onChangeText('charger'));
  await press('Test Shop');
  await editProductName('Travel charger');
  await press('Save changes');
  expect(screenText()).toContain('Travel charger');
  expect(native.save).toHaveBeenLastCalledWith(
    scan.id,
    expect.stringContaining('Travel charger'),
  );
  expect(native.importInvoice).toHaveBeenCalledTimes(1);
});
test('a scan with no recognized text can be completed and saved offline', async () => {
  native.importInvoice.mockResolvedValue({ ...scan, pages: [[]] });
  await press('Upload invoice');
  expect(screenText()).toContain('Review invoice');
  await editProductName('Lamp');
  await press('Save purchase');
  expect(native.save).toHaveBeenCalledTimes(1);
  expect(screenText()).toContain('My purchases');
  expect(screenText()).toContain('Lamp');
});
test('an import error is recoverable and does not create a purchase', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  native.importInvoice.mockRejectedValue(
    new Error('This invoice exceeds 15 MB.'),
  );
  await press('Upload invoice');
  expect(alert).toHaveBeenCalledWith(
    'Invoice error',
    'This invoice exceeds 15 MB.',
  );
  expect(native.save).not.toHaveBeenCalled();
  expect(screenText()).toContain('Upload invoice');
});
