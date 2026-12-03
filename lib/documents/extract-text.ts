import { inflateRawSync } from "zlib";

const ZIP_EOCD_SIG = 0x06054b50;
const ZIP_CD_SIG = 0x02014b50;
const ZIP_LOCAL_SIG = 0x04034b50;

interface Matrix2DLike {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

/**
 * Pure-JS 2D DOMMatrix polyfill for headless/serverless Node runtimes where
 * `@napi-rs/canvas` is unavailable.
 */
class PolyfillDOMMatrix implements Matrix2DLike {
  a = 1;
  b = 0;
  c = 0;
  d = 1;
  e = 0;
  f = 0;
  is2D = true;

  constructor(init?: number[] | string) {
    if (Array.isArray(init) && init.length >= 6) {
      [this.a, this.b, this.c, this.d, this.e, this.f] = init;
    }
  }

  get isIdentity(): boolean {
    return (
      this.a === 1 &&
      this.b === 0 &&
      this.c === 0 &&
      this.d === 1 &&
      this.e === 0 &&
      this.f === 0
    );
  }

  private clone(): PolyfillDOMMatrix {
    return new PolyfillDOMMatrix([this.a, this.b, this.c, this.d, this.e, this.f]);
  }

  multiplySelf(other: Matrix2DLike): this {
    const { a, b, c, d, e, f } = this;
    this.a = a * other.a + c * other.b;
    this.b = b * other.a + d * other.b;
    this.c = a * other.c + c * other.d;
    this.d = b * other.c + d * other.d;
    this.e = a * other.e + c * other.f + e;
    this.f = b * other.e + d * other.f + f;
    return this;
  }

  preMultiplySelf(other: Matrix2DLike): this {
    const next = new PolyfillDOMMatrix([
      other.a,
      other.b,
      other.c,
      other.d,
      other.e,
      other.f,
    ]).multiplySelf(this);
    this.a = next.a;
    this.b = next.b;
    this.c = next.c;
    this.d = next.d;
    this.e = next.e;
    this.f = next.f;
    return this;
  }

  translate(tx = 0, ty = 0): PolyfillDOMMatrix {
    return this.clone().multiplySelf({ a: 1, b: 0, c: 0, d: 1, e: tx, f: ty });
  }

  scale(sx = 1, sy = sx): PolyfillDOMMatrix {
    return this.clone().multiplySelf({ a: sx, b: 0, c: 0, d: sy, e: 0, f: 0 });
  }

  invertSelf(): this {
    const det = this.a * this.d - this.b * this.c;
    if (!det) {
      this.a = NaN;
      this.b = NaN;
      this.c = NaN;
      this.d = NaN;
      this.e = NaN;
      this.f = NaN;
      return this;
    }
    const { a, b, c, d, e, f } = this;
    this.a = d / det;
    this.b = -b / det;
    this.c = -c / det;
    this.d = a / det;
    this.e = (c * f - d * e) / det;
    this.f = (b * e - a * f) / det;
    return this;
  }

  transformPoint(point?: { x?: number; y?: number }): {
    x: number;
    y: number;
    z: number;
    w: number;
  } {
    const px = point?.x ?? 0;
    const py = point?.y ?? 0;
    return {
      x: this.a * px + this.c * py + this.e,
      y: this.b * px + this.d * py + this.f,
      z: 0,
      w: 1,
    };
  }
}

class PolyfillImageData {
  data: Uint8ClampedArray;
  width: number;
  height: number;

  constructor(dataOrWidth: Uint8ClampedArray | number, widthOrHeight: number, height?: number) {
    if (typeof dataOrWidth === "number") {
      this.width = dataOrWidth;
      this.height = widthOrHeight;
      this.data = new Uint8ClampedArray(this.width * this.height * 4);
    } else {
      this.data = dataOrWidth;
      this.width = widthOrHeight;
      this.height = height ?? Math.floor(dataOrWidth.length / (4 * Math.max(1, widthOrHeight)));
    }
  }
}

class PolyfillPath2D {
  addPath(): void {}
}

function ensurePdfNodeGlobals(): void {
  const g = globalThis as Record<string, unknown>;
  if (typeof g.DOMMatrix === "undefined") {
    g.DOMMatrix = PolyfillDOMMatrix;
  }
  if (typeof g.ImageData === "undefined") {
    g.ImageData = PolyfillImageData;
  }
  if (typeof g.Path2D === "undefined") {
    g.Path2D = PolyfillPath2D;
  }
}

async function ensurePdfWorkerReady(): Promise<void> {
  const g = globalThis as Record<string, unknown>;
  const existing = g.pdfjsWorker as { WorkerMessageHandler?: unknown } | undefined;
  if (!existing?.WorkerMessageHandler) {
    g.pdfjsWorker = await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
  }
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) =>
      String.fromCodePoint(parseInt(hex, 16))
    )
    .replace(/&#(\d+);/g, (_, dec: string) =>
      String.fromCodePoint(parseInt(dec, 10))
    )
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function findZipEndOfCentralDirectory(buf: Buffer): number {
  const minOffset = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= minOffset; i--) {
    if (buf.readUInt32LE(i) === ZIP_EOCD_SIG) {
      return i;
    }
  }
  return -1;
}

/**
 * Extracts plain text from a `.docx` buffer by locating `word/document.xml`
 * via the ZIP central directory and stripping OOXML markup.
 */
export function extractDocxText(buf: Buffer): string {
  const eocdOffset = findZipEndOfCentralDirectory(buf);
  if (eocdOffset === -1) {
    throw new Error("Invalid DOCX archive: ZIP End of Central Directory not found.");
  }

  const centralDirSize = buf.readUInt32LE(eocdOffset + 12);
  const centralDirOffset = buf.readUInt32LE(eocdOffset + 16);
  const centralDirEnd = Math.min(buf.length, centralDirOffset + centralDirSize);

  let offset = centralDirOffset;
  while (offset + 46 <= centralDirEnd) {
    if (buf.readUInt32LE(offset) !== ZIP_CD_SIG) {
      break;
    }

    const compressionMethod = buf.readUInt16LE(offset + 10);
    const compressedSize = buf.readUInt32LE(offset + 20);
    const fileNameLen = buf.readUInt16LE(offset + 28);
    const extraLen = buf.readUInt16LE(offset + 30);
    const commentLen = buf.readUInt16LE(offset + 32);
    const localHeaderOffset = buf.readUInt32LE(offset + 42);

    const nameStart = offset + 46;
    const entryName = buf.subarray(nameStart, nameStart + fileNameLen).toString("utf-8");

    if (entryName === "word/document.xml") {
      if (localHeaderOffset + 30 > buf.length || buf.readUInt32LE(localHeaderOffset) !== ZIP_LOCAL_SIG) {
        throw new Error("Invalid DOCX archive: corrupted local entry header.");
      }

      const localNameLen = buf.readUInt16LE(localHeaderOffset + 26);
      const localExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
      const dataEnd = dataStart + compressedSize;

      if (dataEnd > buf.length) {
        throw new Error("Invalid DOCX archive: truncated document payload.");
      }

      const compressed = buf.subarray(dataStart, dataEnd);
      let xmlBuf: Buffer;
      if (compressionMethod === 0) {
        xmlBuf = compressed;
      } else if (compressionMethod === 8) {
        xmlBuf = inflateRawSync(compressed);
      } else {
        throw new Error(`Unsupported DOCX compression method: ${compressionMethod}`);
      }

      const xml = xmlBuf.toString("utf-8");
      const withBreaks = xml
        .replace(/<\/w:p>/g, "\n")
        .replace(/<\/w:tr>/g, "\n")
        .replace(/<\/w:tc>/g, " ")
        .replace(/<w:(?:br|cr)[^>]*\/>/g, "\n")
        .replace(/<w:tab[^>]*\/>/g, "\t")
        .replace(/<[^>]+>/g, "");

      return decodeXmlEntities(withBreaks)
        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
    }

    offset = nameStart + fileNameLen + extraLen + commentLen;
  }

  throw new Error("Invalid DOCX archive: word/document.xml not found.");
}

/**
 * Extracts text from `.pdf`, `.docx`, `.md`, or `.txt` document buffers.
 */
export async function extractTextFromDocument(
  fileData: Buffer,
  fileName?: string
): Promise<string> {
  const ext = fileName?.split(".").pop()?.toLowerCase();

  if (ext === "md" || ext === "txt") {
    return fileData.toString("utf-8");
  }

  if (ext === "docx") {
    return extractDocxText(fileData);
  }

  const isPdfMagic = fileData.subarray(0, 5).toString("ascii") === "%PDF-";
  const isZipMagic =
    fileData.length >= 4 && fileData.readUInt32LE(0) === ZIP_LOCAL_SIG;

  if (!ext && isZipMagic) {
    return extractDocxText(fileData);
  }

  if (ext === "pdf" || isPdfMagic) {
    ensurePdfNodeGlobals();
    await ensurePdfWorkerReady();
    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: new Uint8Array(fileData) });
    try {
      const result = await parser.getText();
      return result.text;
    } finally {
      await parser.destroy();
    }
  }

  if (!ext) {
    return fileData.toString("utf-8");
  }

  throw new Error(`Unsupported document format ".${ext}". Please upload a PDF, DOCX, MD, or TXT file.`);
}
