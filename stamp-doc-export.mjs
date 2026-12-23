const encoder = new TextEncoder();
const encode = value => encoder.encode(value);

const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value;
});

function zip(files) {
  const local = [];
  const directory = [];
  let offset = 0;
  let directorySize = 0;
  for (const { name, bytes } of files) {
    const path = encode(name);
    const sum = (bytes.reduce((crc, value) => crcTable[(crc ^ value) & 255] ^ (crc >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0;
    const header = new DataView(new ArrayBuffer(30));
    header.setUint32(0, 0x04034b50, true);
    header.setUint16(4, 20, true);
    header.setUint16(6, 0x800, true);
    header.setUint16(12, 33, true);
    header.setUint32(14, sum, true);
    header.setUint32(18, bytes.length, true);
    header.setUint32(22, bytes.length, true);
    header.setUint16(26, path.length, true);
    const record = new DataView(new ArrayBuffer(46));
    record.setUint32(0, 0x02014b50, true);
    record.setUint16(4, 20, true);
    new Uint8Array(record.buffer, 6, 26).set(new Uint8Array(header.buffer, 4, 26));
    record.setUint32(42, offset, true);
    local.push(header.buffer, path, bytes);
    directory.push(record.buffer, path);
    offset += 30 + path.length + bytes.length;
    directorySize += 46 + path.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, offset, true);
  return new Blob([...local, ...directory, end.buffer], { type: 'application/zip' });
}

function makePdf(images, width, height) {
  const pageWidth = 841.89;
  const pageHeight = 595.28;
  const parts = [];
  const offsets = [0];
  let position = 0;
  function append(value) {
    const bytes = typeof value === 'string' ? encode(value) : value;
    parts.push(bytes);
    position += bytes.length;
  }
  function object(number, content, stream) {
    offsets[number] = position;
    append(number + ' 0 obj\n' + content);
    if (stream) {
      append('\nstream\n');
      append(stream);
      append('\nendstream');
    }
    append('\nendobj\n');
  }
  append('%PDF-1.4\n');
  append(Uint8Array.of(37, 226, 227, 207, 211, 10));
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  const kids = images.map((_, index) => (3 + index * 3) + ' 0 R').join(' ');
  object(2, '<< /Type /Pages /Count ' + images.length + ' /Kids [' + kids + '] >>');
  images.forEach((image, index) => {
    const n = 3 + index * 3;
    const commands = encode('q\n' + pageWidth + ' 0 0 ' + pageHeight + ' 0 0 cm\n/Artwork Do\nQ\n');
    object(n, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pageWidth + ' ' + pageHeight
      + '] /Resources << /XObject << /Artwork ' + (n + 2) + ' 0 R >> >> /Contents ' + (n + 1) + ' 0 R >>');
    object(n + 1, '<< /Length ' + commands.length + ' >>', commands);
    object(n + 2, '<< /Type /XObject /Subtype /Image /Width ' + width + ' /Height ' + height
      + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + image.length + ' >>', image);
  });
  const xref = position;
  append('xref\n0 ' + offsets.length + '\n0000000000 65535 f \n');
  for (const offset of offsets.slice(1)) append(String(offset).padStart(10, '0') + ' 00000 n \n');
  append('trailer\n<< /Size ' + offsets.length + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
  return new Blob(parts, { type: 'application/pdf' });
}

function imageBlob(canvas, type = 'image/png') {
  return new Promise((resolve, reject) => canvas.toBlob(
    blob => blob ? resolve(blob) : reject(new Error('The browser could not encode an image.')), type, 0.96));
}
const asBytes = async blob => new Uint8Array(await blob.arrayBuffer());

function safeName(value) {
  return value.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}._-]+/gu, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 85) || 'brand';
}

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
