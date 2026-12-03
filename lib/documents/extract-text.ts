import { inflateRawSync } from "zlib";

const ZIP_EOCD_SIG = 0x06054b50;
const ZIP_CD_SIG = 0x02014b50;
const ZIP_LOCAL_SIG = 0x04034b50;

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
