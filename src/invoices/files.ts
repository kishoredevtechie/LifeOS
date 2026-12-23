import { NativeModules } from 'react-native';
import type { Scan } from './model';

export type Source = 'files' | 'photos' | 'camera' | 'sample';
export const files = NativeModules.InvoiceFiles as {
  library(): Promise<{ root: string; records: string[] }>;
  importInvoice(source: Source, sample: string): Promise<Scan | null>;
  save(id: string, json: string): Promise<void>;
  remove(id: string): Promise<void>;
};

// An ASCII PDF fixture keeps byte offsets identical on both native bridges.
// It follows exactly the same rendering and recognition path as a picked PDF.
export function samplePDF() {
  const text = (x: number, y: number, size: number, label: string) =>
    'BT /F ' + size + ' Tf ' + x + ' ' + y + ' Td (' + label + ') Tj ET\n';
  const content = [
    '0.03 0.26 0.23 rg\n',
    text(48, 700, 29, 'Pine & Pixel'),
    text(395, 700, 17, 'TAX INVOICE'),
    '0.05 0.13 0.13 rg\n',
    text(48, 626, 16, 'Invoice No: PP-2048'),
    text(48, 594, 16, 'Purchase date: 15 Dec 2026'),
    '0.89 0.94 0.92 rg 42 500 495 40 re f 0.05 0.13 0.13 rg\n',
    text(48, 514, 15, 'Product'),
    text(320, 514, 15, 'Qty'),
    text(408, 514, 15, 'Amount'),
    text(48, 466, 16, 'Studio headphones'),
    text(326, 466, 16, '1'),
    text(408, 466, 16, '8,490.00'),
    text(48, 438, 14, 'Warranty: 12 months'),
    text(48, 382, 16, 'USB-C cable'),
    text(326, 382, 16, '2'),
    text(408, 382, 16, '980.00'),
    '0.6 G 48 342 m 530 342 l S\n',
    text(48, 303, 18, 'Total'),
    text(365, 303, 18, 'INR 9,470.00'),
    text(48, 80, 12, 'Sample invoice for LifeOS'),
  ].join('');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 580 760] /Resources << /Font << /F 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length ' + content.length + ' >>\nstream\n' + content + 'endstream',
  ];
  let pdf = '%PDF-1.4\n';
  let xref = 'xref\n0 6\n0000000000 65535 f \n';
  objects.forEach((object, i) => {
    xref += String(pdf.length).padStart(10, '0') + ' 00000 n \n';
    pdf += i + 1 + ' 0 obj\n' + object + '\nendobj\n';
  });
  return (
    pdf +
    xref +
    'trailer\n<< /Root 1 0 R /Size 6 >>\nstartxref\n' +
    pdf.length +
    '\n%%EOF\n'
  );
}
