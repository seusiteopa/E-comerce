import type { Line } from "@/lib/print/ticket-format";

/**
 * Codificador ESC/POS puro (testável): transforma as linhas do cupom nos
 * bytes que a impressora térmica Bluetooth entende — inicializa, alinha,
 * negrito, avança o papel e corta (quando a impressora tem guilhotina).
 */
export function encodeEscPos(lines: Line[]): Uint8Array {
  const bytes: number[] = [0x1b, 0x40]; // ESC @ — inicializa
  const encoder = new TextEncoder();
  for (const line of lines) {
    const align = line.align === "center" ? 1 : line.align === "right" ? 2 : 0;
    bytes.push(0x1b, 0x61, align); // ESC a — alinhamento
    bytes.push(0x1b, 0x45, line.bold ? 1 : 0); // ESC E — negrito
    // Impressora térmica comum não tem acento: as linhas já vêm sem acento.
    for (const b of encoder.encode(line.text || " ")) bytes.push(b < 128 ? b : 0x3f);
    bytes.push(0x0a);
  }
  bytes.push(0x1b, 0x45, 0, 0x1b, 0x61, 0);
  bytes.push(0x1b, 0x64, 3); // ESC d 3 — avança 3 linhas
  bytes.push(0x1d, 0x56, 0x42, 0x00); // GS V — corte parcial (ignorado sem guilhotina)
  return new Uint8Array(bytes);
}
