import React from 'react';
import { Alert } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import App from '../App';
import { files } from '../src/invoices/files';
import type { Attachment } from '../src/invoices/model';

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
const attachment: Attachment = {
  id: 'synthetic',
  name: 'invoice.jpg',
  ext: 'jpg',
  bytes: 3800,
  pageCount: 1,
};
let tree: ReactTestRenderer;
beforeEach(async () => {
  jest.clearAllMocks();
  // These tests exercise the app around the mocked native attachment bridge.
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
      node.props.accessibilityLabel === 'Product name' &&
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
  native.importInvoice.mockResolvedValue(attachment);
  await press('Photos');
  expect(screenText()).toContain('Add purchase');
  expect(screenText()).not.toMatch(
    /Seller|Currency|Invoice number|Quantity|Line total/,
  );
  expect(native.save).not.toHaveBeenCalled();
  await press('View invoice');
  expect(screenText()).toContain('Invoice preview');
  await press('Close preview');
  await editProductName('Wall charger');
  await press('Add product');
  await press('Remove product 2');
  await press('Save purchase');
  expect(native.save).toHaveBeenCalledTimes(1);
  expect(JSON.parse(native.save.mock.calls[0][1])).toMatchObject({
    items: [{ name: 'Wall charger', warranty: 'unknown' }],
  });
  expect(screenText()).toContain('My purchases');
  await press('Wall charger');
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
  expect(native.remove).toHaveBeenCalledWith(attachment.id);
  expect(screenText()).toContain('Try a sample invoice');
});
test('a saved purchase is searchable and editable after an offline restart', async () => {
  native.importInvoice.mockResolvedValue(attachment);
  await press('Upload invoice');
  await editProductName('Charger');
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
  await press('Charger');
  await editProductName('Travel charger');
  await press('Save changes');
  expect(screenText()).toContain('Travel charger');
  expect(native.save).toHaveBeenLastCalledWith(
    attachment.id,
    expect.stringContaining('Travel charger'),
  );
  expect(native.importInvoice).toHaveBeenCalledTimes(1);
});
test('a PDF stays viewable across pages and requires a user-entered name', async () => {
  native.importInvoice.mockResolvedValue({
    ...attachment,
    name: 'bill.pdf',
    ext: 'pdf',
    pageCount: 2,
  });
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await press('Upload invoice');
  await press('Save purchase');
  expect(alert).toHaveBeenCalled();
  expect(native.save).not.toHaveBeenCalled();
  await editProductName('Lamp');
  await press('Save purchase');
  await press('Lamp');
  await press('View invoice');
  await press('Next page');
  expect(screenText()).toContain('file:///local/synthetic/1.jpg');
  await press('Previous page');
  expect(screenText()).toContain('file:///local/synthetic/0.jpg');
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

test('a manual warranty stays attached to the purchased product and original bill', async () => {
  native.importInvoice.mockResolvedValue(attachment);
  await press('Upload invoice');
  await editProductName('Desk fan');
  await act(async () =>
    tree.root
      .find(
        node =>
          node.props.accessibilityLabel === 'Purchase date' &&
          !!node.props.onChangeText,
      )
      .props.onChangeText('2025-05-10'),
  );
  const yes = tree.root.find(
    node =>
      node.props.accessibilityRole === 'radio' &&
      !!node.props.onPress &&
      node.findAll(child => child.props.children === 'Yes').length > 0,
  );
  await act(async () => yes.props.onPress());
  await act(async () =>
    tree.root
      .find(
        node =>
          node.props.accessibilityLabel === 'Months' &&
          !!node.props.onChangeText,
      )
      .props.onChangeText('24'),
  );
  await press('Save purchase');
  expect(screenText()).toContain('2027-05-10');
  expect(JSON.parse(native.save.mock.calls[0][1])).toEqual({
    ...attachment,
    created: expect.any(Number),
    date: '2025-05-10',
    items: [{ name: 'Desk fan', warranty: 'yes', months: '24', expiry: '' }],
  });
});
