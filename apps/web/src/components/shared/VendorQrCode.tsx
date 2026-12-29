import { useMemo } from 'react';

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Displays a vendor's uploaded bank QR code image, or generates a crisp
 * deterministic QR matrix placeholder styled like standard Nepalese bank QR slips.
 */
export function VendorQrCode({
  qrCodeUrl,
  accountNumber,
  vendorName,
  bankName,
  size = 164,
}: {
  qrCodeUrl?: string;
  accountNumber: string;
  vendorName: string;
  bankName: string;
  size?: number;
}) {
  const modules = useMemo(() => {
    const dim = 21;
    const grid: boolean[][] = Array.from({ length: dim }, () =>
      Array(dim).fill(false)
    );

    const drawFinder = (r0: number, c0: number) => {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          const isOuter = r === 0 || r === 6 || c === 0 || c === 6;
          const isInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          grid[r0 + r][c0 + c] = isOuter || isInner;
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, dim - 7);
    drawFinder(dim - 7, 0);

    let seed = hashSeed(`${accountNumber}|${vendorName}`);
    for (let r = 0; r < dim; r++) {
      for (let c = 0; c < dim; c++) {
        const inTopLeft = r < 8 && c < 8;
        const inTopRight = r < 8 && c >= dim - 8;
        const inBottomLeft = r >= dim - 8 && c < 8;
        if (inTopLeft || inTopRight || inBottomLeft) continue;
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        grid[r][c] = (seed & 1) === 1;
      }
    }
    return grid;
  }, [accountNumber, vendorName]);

  if (qrCodeUrl) {
    return (
      <div className="inline-flex flex-col items-center p-3 bg-white border border-zinc-200 rounded-xl">
        <img
          src={qrCodeUrl}
          alt={`${vendorName} bank transfer QR code`}
          referrerPolicy="no-referrer"
          style={{ width: size, height: size }}
          className="object-contain rounded-md"
        />
        <span className="mt-2 text-[11px] font-medium text-zinc-600">
          {bankName}
        </span>
      </div>
    );
  }

  const dim = modules.length;
  const cell = 6;
  const pad = 12;
  const total = dim * cell + pad * 2;

  return (
    <div className="inline-flex flex-col items-center p-3 bg-white border border-zinc-200 rounded-xl">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${total} ${total}`}
        role="img"
        aria-label={`Bank payment QR for ${vendorName}`}
        className="bg-white"
      >
        <rect width={total} height={total} fill="#FFFFFF" />
        {modules.map((row, r) =>
          row.map((on, c) =>
            on ? (
              <rect
                key={`${r}-${c}`}
                x={pad + c * cell}
                y={pad + r * cell}
                width={cell}
                height={cell}
                fill="#18181B"
              />
            ) : null
          )
        )}
      </svg>
      <div className="mt-2 text-center">
        <p className="text-[11px] font-semibold text-zinc-900">{bankName}</p>
        <p className="text-[10px] text-zinc-500 font-mono tabular-nums">
          Fonepay / NepalPay QR
        </p>
      </div>
    </div>
  );
}
