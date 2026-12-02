<div align="center">
  <img src="docs/convertly-banner.svg" alt="Convertly — convert files, keep them local" width="100%" />
  <p><strong>A browser-first file converter and compressor.</strong><br />Convert common formats without sending your files to a server.</p>
  <p>
    <a href="https://convertly.wenspire.tech"><strong>Open the live app →</strong></a><br />
    <a href="https://github.com/amanrawat162006-eng/convertly/stargazers"><img src="https://img.shields.io/github/stars/amanrawat162006-eng/convertly?style=flat&color=458ac4" alt="GitHub stars" /></a>
    <a href="https://github.com/amanrawat162006-eng/convertly/commits/main"><img src="https://img.shields.io/github/last-commit/amanrawat162006-eng/convertly?style=flat&color=458ac4" alt="Last commit" /></a>
    <img src="https://img.shields.io/badge/processing-in%20your%20browser-477d66?style=flat" alt="Processed in your browser" />
  </p>
</div>

## What it does

Convertly converts images and text-based files, and can create smaller copies where the browser supports it. Drop in one or more files, choose an output, and download the result. Conversion and compression happen in the browser; file contents are not uploaded to a Convertly server.

### Convert

| Input | Available outputs |
| --- | --- |
| PNG, JPG/JPEG, WebP, GIF, BMP, SVG, AVIF, TIFF, ICO | PNG, JPG, WebP, AVIF, BMP, ICO, SVG, PDF |
| TXT, Markdown, CSV, JSON, XML, HTML, RTF, YAML, INI, LOG | TXT, Markdown, CSV, JSON, XML, HTML, RTF, PDF |

- CSV → JSON produces an array of row objects. JSON arrays of objects → CSV are also supported.
- Image → PDF and text → PDF are supported.
- Image inputs such as AVIF and TIFF depend on browser decoding support. AVIF output appears only when the browser can encode it.
- GIF input uses the frame displayed by the browser.

### Compress

- Images are re-encoded as WebP (or JPG when WebP encoding is unavailable) at several quality levels. Only options smaller than the original are offered.
- Other files can be compressed to GZIP when the browser supports the Compression Streams API.

## Run locally

**Requirements:** Node.js 22.12+ or 20.19+ and npm.

```bash
git clone https://github.com/amanrawat162006-eng/convertly.git
cd convertly
npm install
npm run dev
```

Open the local address printed by Vite. To create the standalone page:

```bash
npm run build
```

The build writes a self-contained `index.html` and a copy under `dist/`.

## Stack

- React
- [Motion for React](https://motion.dev/docs/react) for interface transitions and reduced-motion support
- Vite
- Browser APIs: Canvas, File, Blob, and Compression Streams

## Current limits

PDF input parsing, Office files, video, audio, and archives are not included. Image format support varies by browser. Large files may need more memory because processing happens on the device.

## Contributing

Bug reports and focused improvements are welcome. Please include your browser and operating system for conversion issues, along with the input format, desired output, and any error shown by the app. Do not attach private files; a small synthetic sample is usually enough.
