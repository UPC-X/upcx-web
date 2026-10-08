import { describe, expect, it } from 'vitest';
import {
  evidenceDimensions,
  validateEvidence,
  InvalidEvidence,
  EVIDENCE_MAX_BYTES,
} from './validation';
function png(width: number, height: number) {
  const bytes = new Uint8Array(33);
  bytes.set([137, 80, 78, 71, 13, 10, 26, 10]);
  const view = new DataView(bytes.buffer);
  view.setUint32(8, 13);
  bytes.set([73, 72, 68, 82], 12);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return bytes;
}
const file = (bytes: Uint8Array, size = bytes.length) =>
  ({ size, arrayBuffer: async () => bytes.buffer }) as File;
describe('safe evidence input', () => {
  it('reads actual PNG/JPEG dimensions and accepts exactly 20 MP', async () => {
    expect(await validateEvidence(file(png(5000, 4000)))).toEqual({ width: 5000, height: 4000 });
    const jpeg = new Uint8Array([
      255, 216, 255, 224, 0, 4, 0, 0, 255, 194, 0, 11, 8, 1, 44, 2, 88, 1, 1, 17, 0,
    ]);
    expect(evidenceDimensions(jpeg)).toEqual({ width: 600, height: 300 });
  });
  it('rejects oversized dimensions before creating or decoding a preview', async () => {
    await expect(validateEvidence(file(png(5001, 4000)))).rejects.toEqual(
      new InvalidEvidence('pixels'),
    );
    await expect(validateEvidence(file(png(0, 4000)))).rejects.toEqual(
      new InvalidEvidence('invalid'),
    );
  });
  it('enforces the binary 5 MiB bound and rejects empty or non-image files', async () => {
    await expect(validateEvidence(file(png(1, 1), EVIDENCE_MAX_BYTES))).resolves.toEqual({
      width: 1,
      height: 1,
    });
    await expect(validateEvidence(file(png(1, 1), EVIDENCE_MAX_BYTES + 1))).rejects.toEqual(
      new InvalidEvidence('size'),
    );
    await expect(validateEvidence(file(new Uint8Array()))).rejects.toEqual(
      new InvalidEvidence('size'),
    );
    await expect(validateEvidence(file(new Uint8Array([71, 73, 70, 56])))).rejects.toEqual(
      new InvalidEvidence('format'),
    );
  });
  it('rejects truncated PNG headers and corrupt JPEG segments', () => {
    expect(() => evidenceDimensions(png(1, 1).slice(0, 24))).toThrow(InvalidEvidence);
    expect(() => evidenceDimensions(new Uint8Array([255, 216, 255, 192, 0, 255]))).toThrow(
      InvalidEvidence,
    );
  });
});
