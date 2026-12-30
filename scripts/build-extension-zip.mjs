#!/usr/bin/env node
/**
 * Gera os ícones PNG oficiais da extensão Chrome "Radar de compras e revendas PVSR"
 * (16x16, 48x48, 128x128) e empacota a pasta /extension em
 * /public/downloads/radar-pvsr-chrome-extension.zip (PKZIP padrão, zero dependências externas).
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");
const EXT_DIR = path.join(ROOT, "extension");
const ICONS_DIR = path.join(EXT_DIR, "icons");
const DOWNLOADS_DIR = path.join(ROOT, "public", "downloads");
const ZIP_OUTPUT = path.join(DOWNLOADS_DIR, "radar-pvsr-chrome-extension.zip");

// ─── CRC32 (IEEE 802.3) ───────────────────────────────────────────────────────
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// ─── Gerador de PNG RGBA válido (ícone Radar PVSR: disco espacial + aro dourado + radar verde) ───
function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function renderRadarIconPng(size) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const cx = (size - 1) / 2;
  const cy = (size - 1) / 2;
  const maxR = size * 0.48;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter type None

    for (let x = 0; x < size; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);
      const norm = dist / maxR;
      const angle = Math.atan2(dy, dx); // -PI..PI

      let r = 5;
      let g = 8;
      let b = 15;
      let a = 255;

      if (norm > 1.03) {
        a = 0;
      } else if (norm > 0.88) {
        // Aro dourado
        r = 212;
        g = 175;
        b = 55;
      } else {
        // Fundo espacial escuro com brilho radial
        const glow = Math.max(0, 1 - norm * 1.1);
        r = Math.round(6 + glow * 8);
        g = Math.round(14 + glow * 32);
        b = Math.round(28 + glow * 26);

        // Setor de varredura verde-radar (quadrante superior direito)
        if (angle > -1.35 && angle < -0.15) {
          const sweepStrength = (angle + 1.35) / 1.2;
          r = Math.min(255, Math.round(r + 10 * sweepStrength));
          g = Math.min(255, Math.round(g + 175 * sweepStrength * (1 - norm * 0.25)));
          b = Math.min(255, Math.round(b + 105 * sweepStrength * (1 - norm * 0.25)));
        }

        // Anéis concêntricos de radar
        const ringWidth = Math.max(0.055, 1.2 / size);
        if (
          Math.abs(norm - 0.62) < ringWidth ||
          Math.abs(norm - 0.34) < ringWidth
        ) {
          r = 16;
          g = 232;
          b = 138;
        }

        // Linhas da mira cruzada
        const axisTol = Math.max(0.65, size * 0.025);
        if ((Math.abs(dx) < axisTol || Math.abs(dy) < axisTol) && norm < 0.84) {
          r = Math.round(r * 0.55 + 212 * 0.45);
          g = Math.round(g * 0.55 + 175 * 0.45);
          b = Math.round(b * 0.55 + 55 * 0.45);
        }

        // Ponto alvo verde brilhante no quadrante varrido
        const targetDist = Math.hypot(dx - maxR * 0.38, dy + maxR * 0.34);
        if (targetDist < Math.max(1.3, size * 0.09)) {
          r = 16;
          g = 242;
          b = 148;
        }

        // Núcleo dourado central
        if (norm < 0.13) {
          r = 245;
          g = 212;
          b = 104;
        }
      }

      const px = rowStart + 1 + x * 4;
      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
      raw[px + 3] = a;
    }
  }

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// ─── Empacotador PKZIP padrão ─────────────────────────────────────────────────
function listFilesRecursive(dir, baseDir = dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...listFilesRecursive(fullPath, baseDir));
    } else if (entry.isFile()) {
      const rel = path.relative(baseDir, fullPath).split(path.sep).join("/");
      files.push({ fullPath, rel });
    }
  }
  return files.sort((a, b) => a.rel.localeCompare(b.rel));
}

function createZipBuffer(files) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  for (const file of files) {
    const content = fs.readFileSync(file.fullPath);
    const compressed = zlib.deflateRawSync(content, { level: 9 });
    const nameBuf = Buffer.from(file.rel, "utf8");
    const checksum = crc32(content);

    // Local File Header
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 flag
    localHeader.writeUInt16LE(8, 8); // deflate
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(content.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    // Central Directory Header
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 flag
    centralHeader.writeUInt16LE(8, 10); // deflate
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(content.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

function main() {
  if (!fs.existsSync(EXT_DIR)) {
    throw new Error(`Pasta da extensão não encontrada em ${EXT_DIR}`);
  }

  fs.mkdirSync(ICONS_DIR, { recursive: true });
  for (const size of [16, 48, 128]) {
    const png = renderRadarIconPng(size);
    fs.writeFileSync(path.join(ICONS_DIR, `icon${size}.png`), png);
  }

  fs.mkdirSync(DOWNLOADS_DIR, { recursive: true });
  const files = listFilesRecursive(EXT_DIR);
  const zipBuf = createZipBuffer(files);
  fs.writeFileSync(ZIP_OUTPUT, zipBuf);

  console.log(
    `[PVSR] Extensão Chrome empacotada com sucesso (${files.length} arquivos, ${zipBuf.length} bytes): ${ZIP_OUTPUT}`
  );
}

main();
