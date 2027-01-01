import { QrCode } from 'lucide-react';

export function VendorQrCode({
  qrCodeUrl,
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
  if (!qrCodeUrl) {
    return (
      <div
        className="inline-flex flex-col items-center justify-center gap-2 p-3 bg-zinc-50 border border-dashed border-zinc-300 rounded-xl text-zinc-500"
        style={{ width: size, height: size }}
        aria-label={`No bank QR code uploaded for ${vendorName}`}
      >
        <QrCode className="w-8 h-8" />
        <span className="text-[11px] text-center">No QR code provided</span>
      </div>
    );
  }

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
