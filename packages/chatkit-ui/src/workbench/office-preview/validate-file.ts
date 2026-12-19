import type { OfficeRenderer } from './manifest';

const MiB = 1024 * 1024;
const xlsMime = 'application/vnd.ms-excel';

export async function validatePreviewFile(
  blob: Blob,
  renderer: OfficeRenderer,
  signal: AbortSignal,
) {
  if (!blob.size || blob.size > renderer.limit * MiB) throw new Error('size');
  const type = blob.type.split(';')[0].trim().toLowerCase();
  const bytes = new Uint8Array(await blob.arrayBuffer());
  signal.throwIfAborted();
  const generic = !type || type === 'application/octet-stream';
  if (
    renderer.part === 'xl/workbook.xml' &&
    (generic || type === xlsMime) &&
    [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1].every(
      (v, i) => bytes[i] === v,
    )
  )
    return xlsMime;
  if (!generic && type !== renderer.mime && type !== 'application/zip')
    throw new Error('type');
  await checkPackage(bytes, renderer.part, signal);
  return renderer.mime;
}

// Bound the actual decompressed stream as well as the declared size before the
// iframe's renderer parses the package. Reject encrypted, split and ZIP64 archives.
async function checkPackage(
  bytes: Uint8Array<ArrayBuffer>,
  part: string,
  signal: AbortSignal,
) {
  const view = new DataView(bytes.buffer);
  const word = (offset: number) => view.getUint16(offset, true);
  const dword = (offset: number) => view.getUint32(offset, true);
  const invalid = () => new Error('invalid_package');
  if (bytes.length < 22 || dword(0) !== 0x04034b50) throw invalid();
  let end = bytes.length - 22;
  const min = Math.max(0, end - 65535);
  while (
    end >= min &&
    (dword(end) !== 0x06054b50 || end + 22 + word(end + 20) !== bytes.length)
  )
    end--;
  if (end < min || dword(end + 4) || word(end + 8) !== word(end + 10))
    throw invalid();
  const count = word(end + 10),
    directory = dword(end + 16);
  if (count > 4096 || directory + dword(end + 12) !== end) throw invalid();
  const names = new Set<string>();
  const decoder = new TextDecoder();
  let at = directory,
    total = 0;
  for (let i = 0; i < count; i++) {
    signal.throwIfAborted();
    if (dword(at) !== 0x02014b50 || word(at + 8) & 1) throw invalid();
    const method = word(at + 10),
      compressed = dword(at + 20),
      size = dword(at + 24);
    const nameLength = word(at + 28),
      local = dword(at + 42);
    const name = decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength));
    if (
      !name ||
      names.has(name) ||
      name.split('/').includes('..') ||
      name.includes('\\') ||
      name.startsWith('/') ||
      word(at + 34) !== 0 ||
      dword(local) !== 0x04034b50 ||
      word(local + 6) !== word(at + 8) ||
      word(local + 8) !== method ||
      word(local + 26) !== nameLength ||
      decoder.decode(bytes.subarray(local + 30, local + 30 + nameLength)) !==
        name
    )
      throw invalid();
    names.add(name);
    const start = local + 30 + nameLength + word(local + 28);
    if (
      !(word(at + 8) & 8) &&
      (dword(local + 18) !== compressed || dword(local + 22) !== size)
    )
      throw invalid();
    total += size;
    if (total > 128 * MiB || size > 64 * MiB || start + compressed > directory)
      throw invalid();
    if (method === 8) {
      const reader = new Blob([bytes.subarray(start, start + compressed)])
        .stream()
        .pipeThrough(new DecompressionStream('deflate-raw'), { signal })
        .getReader();
      let written = 0;
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          written += value.byteLength;
          if (written > size) throw invalid();
        }
      } finally {
        await reader.cancel();
      }
      if (written !== size) throw invalid();
    } else if (method !== 0 || compressed !== size) throw invalid();
    at += 46 + nameLength + word(at + 30) + word(at + 32);
  }
  if (at !== end || !names.has(part) || !names.has('[Content_Types].xml'))
    throw invalid();
}
