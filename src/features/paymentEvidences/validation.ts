import type {
  EvidenceDetailErrors,
  EvidenceDetailsDraft,
  EvidenceUpload,
} from '@/types/paymentEvidence';
export const EVIDENCE_MAX_BYTES = 5 * 1024 * 1024;
export const EVIDENCE_MAX_PIXELS = 20_000_000;
export const EVIDENCE_NOTE_LIMIT = 300;
export type EvidenceValidationError = 'format' | 'size' | 'pixels' | 'invalid';
export class InvalidEvidence extends Error {
  constructor(readonly reason: EvidenceValidationError) {
    super(reason);
  }
}
// Read dimensions before decoding or creating a preview of potentially oversized images.
export function evidenceDimensions(bytes: Uint8Array): { width: number; height: number } {
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const png = [137, 80, 78, 71, 13, 10, 26, 10];
  if (png.every((byte, index) => bytes[index] === byte)) {
    if (
      bytes.length < 33 ||
      data.getUint32(8) !== 13 ||
      String.fromCharCode(...bytes.slice(12, 16)) !== 'IHDR'
    )
      throw new InvalidEvidence('invalid');
    return { width: data.getUint32(16), height: data.getUint32(20) };
  }
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new InvalidEvidence('format');
  let offset = 2;
  while (offset < bytes.length) {
    if (bytes[offset++] !== 0xff) throw new InvalidEvidence('invalid');
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (marker === undefined || marker === 0xda || marker === 0xd9) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > bytes.length) break;
    const length = data.getUint16(offset);
    if (length < 2 || offset + length > bytes.length) break;
    if (
      [0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(
        marker,
      )
    ) {
      if (length < 8) break;
      return { height: data.getUint16(offset + 3), width: data.getUint16(offset + 5) };
    }
    offset += length;
  }
  throw new InvalidEvidence('invalid');
}
export async function validateEvidence(file: File) {
  if (!file.size || file.size > EVIDENCE_MAX_BYTES) throw new InvalidEvidence('size');
  const size = evidenceDimensions(new Uint8Array(await file.arrayBuffer()));
  if (!size.width || !size.height) throw new InvalidEvidence('invalid');
  if (size.width * size.height > EVIDENCE_MAX_PIXELS) throw new InvalidEvidence('pixels');
  return size;
}
export async function decodeEvidence(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  if (!image.naturalWidth || !image.naturalHeight) throw new InvalidEvidence('invalid');
  if (image.naturalWidth * image.naturalHeight > EVIDENCE_MAX_PIXELS)
    throw new InvalidEvidence('pixels');
}
// Soles with up to two decimals, as the API takes them; a comma is read as the decimal point.
function amountText(value: string) {
  return value.trim().replace(',', '.');
}
export function validateEvidenceDetails(draft: EvidenceDetailsDraft): EvidenceDetailErrors {
  const errors: EvidenceDetailErrors = {};
  const amount = amountText(draft.amount);
  if (amount && (!/^\d{1,8}(?:\.\d{1,2})?$/.test(amount) || Number(amount) <= 0))
    errors.amount = 'amountError';
  if (draft.reference.trim() && !/^[A-Za-z0-9]{1,4}$/.test(draft.reference.trim()))
    errors.reference = 'referenceError';
  return errors;
}
export function evidenceDetails(
  draft: EvidenceDetailsDraft,
): Omit<EvidenceUpload, 'dealId' | 'replacesId'> {
  const amount = amountText(draft.amount),
    reference = draft.reference.trim();
  return {
    ...(draft.method ? { method: draft.method } : {}),
    ...(amount ? { amount } : {}),
    ...(reference ? { reference } : {}),
  };
}
export function validateNote(note: string): EvidenceDetailErrors {
  return note.trim().length > EVIDENCE_NOTE_LIMIT ? { note: 'noteError' } : {};
}
