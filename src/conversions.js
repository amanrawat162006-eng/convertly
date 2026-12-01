const imageExtensions = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg', 'avif', 'tif', 'tiff', 'ico']);
const textExtensions = new Set(['txt', 'md', 'csv', 'json', 'xml', 'html', 'htm', 'rtf', 'yaml', 'yml', 'ini', 'log']);
export const imageTargets = new Set(['png', 'jpg', 'webp', 'avif', 'bmp', 'ico', 'svg']);
const canvasOutputSupport = new Map();

function supportsCanvasOutput(mime) {
  if (!canvasOutputSupport.has(mime)) {
    let supported = false;
    try {
      supported = document.createElement('canvas').toDataURL(mime).startsWith('data:' + mime);
    } catch {
      supported = false;
    }
    canvasOutputSupport.set(mime, supported);
  }
  return canvasOutputSupport.get(mime);
}

export function extension(name) {
  return (name.split('.').pop() || '').toLowerCase();
}

export function isImage(file) {
  return imageExtensions.has(extension(file.name)) || file.type.startsWith('image/');
}

export function isText(file) {
  return textExtensions.has(extension(file.name)) || file.type.startsWith('text/') || file.type === 'application/json' || file.type === 'application/xml';
}

export function availableTargets(file) {
  if (isImage(file)) {
    const targets = new Set([...imageTargets, 'pdf']);
    const source = extension(file.name);
    const sameFormat = source === 'jpeg' ? 'jpg' : source;
    targets.delete(sameFormat);
    const canvasFormats = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif' };
    Object.entries(canvasFormats).forEach(([target, mime]) => {
      if (!supportsCanvasOutput(mime)) targets.delete(target);
    });
    return targets;
  }
  if (isText(file)) {
    const targets = new Set([...textExtensions, 'pdf']);
    const source = extension(file.name);
    const sameFormat = source === 'htm' ? 'html' : source === 'yml' ? 'yaml' : source;
    targets.delete(sameFormat);
    return targets;
  }
  return new Set();
}

export async function compressionCandidates(file) {
  if (isImage(file)) {
    const outputFormat = supportsCanvasOutput('image/webp') ? 'webp' : 'jpg';
    const levels = [
      { quality: 0.9, label: 'High quality' },
      { quality: 0.78, label: 'Balanced' },
      { quality: 0.65, label: 'Compact' },
      { quality: 0.5, label: 'Smaller' },
      { quality: 0.35, label: 'Smallest' },
    ];
    const candidates = [];
    const seenSizes = new Set();
    for (const level of levels) {
      const blob = await imageBlob(file, outputFormat, level.quality);
      if (blob.size < file.size && !seenSizes.has(blob.size)) {
        candidates.push({ blob, extension: outputFormat, size: blob.size, label: level.label });
        seenSizes.add(blob.size);
      }
    }
    return candidates;
  }
  if (!('CompressionStream' in globalThis)) {
    throw new Error('GZIP compression is not available in this browser.');
  }
  const compressed = await new Response(file.stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
  const blob = new Blob([compressed], { type: 'application/gzip' });
  return blob.size < file.size ? [{ blob, extension: 'gz', size: blob.size, label: 'GZIP' }] : [];
}

function imageBlob(file, target, quality) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('This image could not be opened by your browser.'));
    };
    image.onload = async () => {
      URL.revokeObjectURL(url);
      let width = image.naturalWidth;
      let height = image.naturalHeight;
      if (target === 'ico') {
        const scale = Math.min(1, 256 / Math.max(width, height));
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (target === 'jpg' || target === 'bmp' || target === 'ico') {
        context.fillStyle = '#fff';
        context.fillRect(0, 0, width, height);
      }
      context.drawImage(image, 0, 0, width, height);
      if (target === 'svg') {
        resolve(new Blob([
          '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + ' ' + height + '"><image width="100%" height="100%" href="' + canvas.toDataURL('image/png') + '"/></svg>',
        ], { type: 'image/svg+xml' }));
        return;
      }
      if (target === 'bmp') {
        const data = context.getImageData(0, 0, width, height).data;
        const stride = Math.ceil(width * 3 / 4) * 4;
        const pixels = new Uint8Array(stride * height);
        const header = new ArrayBuffer(54);
        const view = new DataView(header);
        view.setUint8(0, 66); view.setUint8(1, 77);
        view.setUint32(2, 54 + pixels.length, true); view.setUint32(10, 54, true);
        view.setUint32(14, 40, true); view.setInt32(18, width, true); view.setInt32(22, height, true);
        view.setUint16(26, 1, true); view.setUint16(28, 24, true); view.setUint32(34, pixels.length, true);
        for (let y = 0; y < height; y += 1) {
          for (let x = 0; x < width; x += 1) {
            const source = ((height - 1 - y) * width + x) * 4;
            const destination = y * stride + x * 3;
            pixels[destination] = data[source + 2];
            pixels[destination + 1] = data[source + 1];
            pixels[destination + 2] = data[source];
          }
        }
        resolve(new Blob([header, pixels], { type: 'image/bmp' }));
        return;
      }
      const mime = target === 'jpg' ? 'image/jpeg' : target === 'ico' ? 'image/png' : 'image/' + target;
      canvas.toBlob(async (blob) => {
        if (!blob || blob.type !== mime) {
          reject(new Error('Your browser cannot encode ' + target.toUpperCase() + ' images.'));
          return;
        }
        if (target === 'ico') {
          const png = new Uint8Array(await blob.arrayBuffer());
          const iconHeader = new ArrayBuffer(22);
          const view = new DataView(iconHeader);
          view.setUint16(2, 1, true); view.setUint16(4, 1, true);
          view.setUint8(6, width >= 256 ? 0 : width); view.setUint8(7, height >= 256 ? 0 : height);
          view.setUint16(10, 1, true); view.setUint16(12, 32, true);
          view.setUint32(14, png.length, true); view.setUint32(18, 22, true);
          resolve(new Blob([iconHeader, png], { type: 'image/x-icon' }));
          return;
        }
        resolve(blob);
      }, mime, quality ?? (target === 'jpg' ? 0.92 : undefined));
    };
    image.src = url;
  });
}

function pdfEscape(text) {
  return Array.from(text).map((character) => character.charCodeAt(0) <= 255 ? character : '?').join('')
    .replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
    .replace(/[\r\n\t]/g, ' ');
}

function makePdf(streams, image) {
  const encoder = new TextEncoder();
  const bytes = (text) => encoder.encode(text);
  const parts = [];
  const offsets = [];
  let position = 0;
  const push = (data) => { parts.push(data); position += data.length; };
  push(bytes('%PDF-1.4\n%'));
  push(new Uint8Array([0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  const object = (id, body) => { offsets[id] = position; push(bytes(id + ' 0 obj\n' + body + '\nendobj\n')); };
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  const pageIds = streams.map((_, index) => 3 + index * (image ? 3 : 2));
  object(2, '<< /Type /Pages /Kids [' + pageIds.map((id) => id + ' 0 R').join(' ') + '] /Count ' + streams.length + ' >>');
  streams.forEach((stream, index) => {
    const pageId = pageIds[index];
    const contentId = pageId + 1;
    const imageId = image ? pageId + 2 : 0;
    const resources = image
      ? '/Resources << /XObject << /Im0 ' + imageId + ' 0 R >> >>'
      : '/Resources << /Font << /F1 ' + (3 + streams.length * 2) + ' 0 R >> >>';
    object(pageId, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] ' + resources + ' /Contents ' + contentId + ' 0 R >>');
    const content = bytes(stream);
    object(contentId, '<< /Length ' + content.length + ' >>\nstream\n' + stream + '\nendstream');
    if (image) {
      offsets[imageId] = position;
      push(bytes(imageId + ' 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + image.width + ' /Height ' + image.height + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + image.bytes.length + ' >>\nstream\n'));
      push(image.bytes);
      push(bytes('\nendstream\nendobj\n'));
    }
  });
  if (!image) object(3 + streams.length * 2, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const xref = position;
  push(bytes('xref\n0 ' + offsets.length + '\n0000000000 65535 f \n'));
  for (let index = 1; index < offsets.length; index += 1) {
    push(bytes(String(offsets[index] || 0).padStart(10, '0') + ' 00000 ' + (offsets[index] ? 'n' : 'f') + ' \n'));
  }
  push(bytes('trailer\n<< /Size ' + offsets.length + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF'));
  return new Blob(parts, { type: 'application/pdf' });
}

async function imagePdf(file) {
  const jpeg = await imageBlob(file, 'jpg');
  const image = await createImageBitmap(jpeg);
  const scale = Math.min(540 / image.width, 720 / image.height);
  const width = Math.round(image.width * scale);
  const height = Math.round(image.height * scale);
  const x = Math.round((612 - width) / 2);
  const y = Math.round((792 - height) / 2);
  return makePdf(['q\n' + width + ' 0 0 ' + height + ' ' + x + ' ' + y + ' cm\n/Im0 Do\nQ'], {
    bytes: new Uint8Array(await jpeg.arrayBuffer()), width: image.width, height: image.height,
  });
}

function parseCsv(text) {
  const rows = []; let row = []; let cell = ''; let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') { cell += '"'; index += 1; }
      else if (character === '"') quoted = false;
      else cell += character;
    } else if (character === '"') quoted = true;
    else if (character === ',') { row.push(cell); cell = ''; }
    else if (character === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (character !== '\r') cell += character;
  }
  row.push(cell);
  if (row.some((value) => value !== '')) rows.push(row);
  return rows;
}

function csvCell(value) {
  const text = String(value ?? '');
  return /[",\n\r]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
}

function textValue(raw, source) {
  if (source === 'json') { const value = JSON.parse(raw); return { text: JSON.stringify(value, null, 2), value }; }
  if (source === 'csv') {
    const rows = parseCsv(raw);
    if (rows.length > 1) {
      const headers = rows[0];
      const value = rows.slice(1).map((row) => Object.fromEntries(headers.map((header, index) => [header, row[index] ?? ''])));
      return { text: JSON.stringify(value, null, 2), value, rows };
    }
    return { text: raw, value: raw, rows };
  }
  if (source === 'html' || source === 'htm') {
    const document = new DOMParser().parseFromString(raw, 'text/html');
    document.querySelectorAll('script,style').forEach((node) => node.remove());
    return { text: document.body.textContent || '', value: raw };
  }
  if (source === 'rtf') {
    let text = raw.replace(/\\'([0-9a-f]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
    text = text.replace(/\\(par|line|row)\b ?/gi, '\n').replace(/\\tab\b ?/gi, '\t')
      .replace(/\\[a-z]+-?\d* ?/gi, '').replace(/\\([^a-z])/gi, '$1').replace(/[{}]/g, '');
    return { text, value: text };
  }
  return { text: raw, value: raw };
}

function htmlDocument(text) {
  const safe = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Converted document</title><style>body{font:16px/1.65 system-ui,sans-serif;max-width:850px;margin:48px auto;padding:0 22px;color:#172337;white-space:pre-wrap}</style></head><body>' + safe + '</body></html>';
}

function textPdf(text) {
  const lines = [];
  text.replace(/\r/g, '').split('\n').forEach((paragraph) => {
    let rest = paragraph;
    while (rest.length > 88) {
      let cut = rest.lastIndexOf(' ', 88);
      if (cut < 30) cut = 88;
      lines.push(rest.slice(0, cut)); rest = rest.slice(cut).trimStart();
    }
    lines.push(rest);
  });
  const pages = [];
  for (let start = 0; start < lines.length || start === 0; start += 48) {
    const commands = ['BT', '/F1 10 Tf', '48 794 Td', '13 TL'];
    lines.slice(start, start + 48).forEach((line) => commands.push('(' + pdfEscape(line) + ') Tj', 'T*'));
    commands.push('ET'); pages.push(commands.join('\n'));
  }
  return makePdf(pages);
}

async function convertText(file, target) {
  const raw = await file.text();
  const source = extension(file.name);
  const parsed = textValue(raw, source);
  let output;
  if (target === 'rtf') {
    const escaped = parsed.text.replace(/\\/g, '\\\\').replace(/{/g, '\\{').replace(/}/g, '\\}')
      .replace(/\r?\n/g, '\\par\n').replace(/[^\x00-\x7f]/g, (character) => '\\u' + (character.charCodeAt(0) > 32767 ? character.charCodeAt(0) - 65536 : character.charCodeAt(0)) + '?');
    output = '{\\rtf1\\ansi\\deff0 {\\fonttbl {\\f0 Arial;}}\\f0\\fs22 ' + escaped + '}';
  } else if (target === 'json') {
    output = source === 'csv' && Array.isArray(parsed.value) ? JSON.stringify(parsed.value, null, 2)
      : source === 'json' ? parsed.text : JSON.stringify({ text: parsed.text }, null, 2);
  } else if (target === 'csv') {
    if (source === 'csv') return new Blob([raw], { type: 'text/csv;charset=utf-8' });
    let values = source === 'json' && Array.isArray(parsed.value) ? parsed.value : [{ text: parsed.text }];
    if (!values.every((value) => value && typeof value === 'object' && !Array.isArray(value))) values = values.map((value) => ({ value }));
    const headers = Array.from(new Set(values.flatMap((value) => Object.keys(value))));
    output = [headers.map(csvCell).join(','), ...values.map((value) => headers.map((header) => csvCell(typeof value[header] === 'object' ? JSON.stringify(value[header]) : value[header])).join(','))].join('\n');
  } else if (target === 'html') output = source === 'html' || source === 'htm' ? raw : htmlDocument(parsed.text);
  else if (target === 'xml') {
    const text = source === 'json' ? JSON.stringify(parsed.value) : parsed.text;
    const safe = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    output = '<?xml version="1.0" encoding="UTF-8"?>\n<document>' + safe + '</document>';
  } else if (target === 'pdf') return textPdf(parsed.text);
  else output = parsed.text;
  const mime = target === 'rtf' ? 'application/rtf' : target === 'html' ? 'text/html;charset=utf-8'
    : target === 'json' ? 'application/json;charset=utf-8' : target === 'csv' ? 'text/csv;charset=utf-8'
      : target === 'xml' ? 'application/xml;charset=utf-8' : 'text/plain;charset=utf-8';
  return new Blob([output], { type: mime });
}

export async function convertFile(file, target) {
  if (isImage(file) && (imageTargets.has(target) || target === 'pdf')) {
    if (target === 'pdf') return imagePdf(file);
    return imageBlob(file, target);
  }
  if (isText(file) && (textExtensions.has(target) || target === 'pdf')) return convertText(file, target);
  throw new Error('Conversion from .' + (extension(file.name) || 'unknown') + ' to .' + target + ' is not supported.');
}
