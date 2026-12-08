// WebSerial / WebUSB DGT Electronic Board Driver & Live FEN Sync Bridge

export interface DgtConnectionStatus {
  connected: boolean;
  transport: 'webserial' | 'webusb' | 'none';
  deviceLabel: string;
  error?: string;
}

const PIECE_CHARS = ['.', 'P', 'R', 'N', 'B', 'K', 'Q', 'p', 'r', 'n', 'b', 'k', 'q'];

export function isWebSerialSupported(): boolean {
  return typeof navigator !== 'undefined' && 'serial' in navigator;
}

export function isWebUsbSupported(): boolean {
  return typeof navigator !== 'undefined' && 'usb' in navigator;
}

export async function connectDgtBoard(params: {
  preferUsb?: boolean;
  onBoardFen?: (fenBoardPart: string) => void;
}): Promise<{ status: DgtConnectionStatus; disconnect: () => Promise<void> }> {
  if (!params.preferUsb && isWebSerialSupported()) {
    try {
      const serialApi = (navigator as unknown as {
        serial: { requestPort: (opts?: unknown) => Promise<{
          open: (opts: { baudRate: number }) => Promise<void>;
          close: () => Promise<void>;
          writable: WritableStream<Uint8Array> | null;
          readable: ReadableStream<Uint8Array> | null;
        }> };
      }).serial;
      const port = await serialApi.requestPort({});
      await port.open({ baudRate: 9600 });

      // DGT_SEND_BRD = 0x42, DGT_SEND_UPDATE_BRD = 0x44
      if (port.writable) {
        const writer = port.writable.getWriter();
        await writer.write(new Uint8Array([0x44, 0x42]));
        writer.releaseLock();
      }

      let active = true;
      const reader = port.readable ? port.readable.getReader() : null;
      if (reader && params.onBoardFen) {
        (async () => {
          const buf: number[] = [];
          while (active) {
            const { value, done } = await reader.read();
            if (done || !value) break;
            for (const b of value) buf.push(b);
            // Parse DGT_BOARD_DUMP (0x86 + 2-byte length + 64 squares)
            const hdrIdx = buf.indexOf(0x86);
            if (hdrIdx !== -1 && buf.length >= hdrIdx + 67) {
              const sqBytes = buf.slice(hdrIdx + 3, hdrIdx + 67);
              buf.splice(0, hdrIdx + 67);
              const fenRows: string[] = [];
              for (let r = 0; r < 8; r++) {
                let rowStr = '';
                let empty = 0;
                for (let c = 0; c < 8; c++) {
                  const code = sqBytes[r * 8 + c] || 0;
                  const ch = PIECE_CHARS[code] || '.';
                  if (ch === '.') empty++;
                  else {
                    if (empty > 0) {
                      rowStr += String(empty);
                      empty = 0;
                    }
                    rowStr += ch;
                  }
                }
                if (empty > 0) rowStr += String(empty);
                fenRows.push(rowStr);
              }
              params.onBoardFen?.(fenRows.join('/'));
            }
          }
        })().catch(() => {
          // ignore read termination
        });
      }

      return {
        status: {
          connected: true,
          transport: 'webserial',
          deviceLabel: 'DGT Smart Board (Serial 9600)',
        },
        disconnect: async () => {
          active = false;
          try {
            if (reader) await reader.cancel();
            await port.close();
          } catch {
            // ignore close error
          }
        },
      };
    } catch (err) {
      return {
        status: {
          connected: false,
          transport: 'webserial',
          deviceLabel: 'Not Connected',
          error:
            err instanceof Error
              ? err.message
              : 'DGT serial connection cancelled or unavailable.',
        },
        disconnect: async () => {},
      };
    }
  }

  if (isWebUsbSupported()) {
    try {
      const usbApi = (navigator as unknown as {
        usb: {
          requestDevice: (opts: { filters: { vendorId?: number }[] }) => Promise<{
            productName?: string;
            open: () => Promise<void>;
            close: () => Promise<void>;
          }>;
        };
      }).usb;
      const dev = await usbApi.requestDevice({ filters: [{ vendorId: 0x0403 }, { vendorId: 0x10c4 }] });
      await dev.open();
      return {
        status: {
          connected: true,
          transport: 'webusb',
          deviceLabel: dev.productName || 'DGT USB e-Board',
        },
        disconnect: async () => {
          try {
            await dev.close();
          } catch {
            // ignore
          }
        },
      };
    } catch (err) {
      return {
        status: {
          connected: false,
          transport: 'webusb',
          deviceLabel: 'Not Connected',
          error:
            err instanceof Error
              ? err.message
              : 'No compatible WebUSB DGT board selected.',
        },
        disconnect: async () => {},
      };
    }
  }

  return {
    status: {
      connected: false,
      transport: 'none',
      deviceLabel: 'Unsupported Browser',
      error: 'WebSerial and WebUSB are unavailable in this browser. Use Chromium desktop over HTTPS/localhost.',
    },
    disconnect: async () => {},
  };
}
