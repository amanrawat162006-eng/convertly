# Convertly

A redesigned React file-converter UI animated with Motion for React (Framer Motion).

## Open the app

Open index.html directly in a modern browser. It is a standalone build and does not need a server. The React source is in src/.

For development, run `npm install` and `npm run dev`, then open the local URL shown by Vite. Run `npm run build` to regenerate the standalone index.html and dist/index.html.

## Supported formats

- Images: PNG, JPG/JPEG, WebP, GIF, BMP, SVG, AVIF, TIFF, and ICO inputs (where the browser can decode them) to PNG, JPG, WebP, AVIF (browser permitting), BMP, ICO, SVG, or PDF. Animated GIF input converts from its displayed frame.
- Text and data: TXT, Markdown, CSV, JSON, XML, HTML, RTF, YAML, INI, and LOG inputs to TXT, Markdown, CSV, JSON, XML, HTML, RTF, or PDF.
- CSV to JSON creates an array of row objects. JSON arrays of objects can be converted to CSV.

PDF input, Office documents, video, audio, and archives are not supported. Some image formats depend on browser support.
