import React, { useState, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Upload } from 'lucide-react';
import { toast } from 'sonner';
import type { Vendor, VendorStatus } from '@/src/types';
import { useMarketplaceStore } from '@/src/store/useMarketplaceStore';
import { fileToDataUrl } from '@/src/lib/utils';
import { Button } from '@/src/components/ui/Button';
import { Input, Select, Textarea } from '@/src/components/ui/Input';
import { VendorQrCode } from '@/src/components/shared/VendorQrCode';

export function VendorSettingsPage() {
  const { vendor } = useOutletContext<{ vendor: Vendor }>();
  const { updateVendorStore, updateVendorBankDetails } = useMarketplaceStore();

  const [name, setName] = useState(vendor.name);
  const [tagline, setTagline] = useState(vendor.tagline);
  const [description, setDescription] = useState(vendor.description);
  const [city, setCity] = useState(vendor.city);
  const [email, setEmail] = useState(vendor.email);
  const [phone, setPhone] = useState(vendor.phone);
  const [status, setStatus] = useState<VendorStatus>(vendor.status);

  const [bankName, setBankName] = useState(vendor.bankDetails.bankName);
  const [accountHolderName, setAccountHolderName] = useState(
    vendor.bankDetails.accountHolderName
  );
  const [accountNumber, setAccountNumber] = useState(
    vendor.bankDetails.accountNumber
  );
  const [branchName, setBranchName] = useState(vendor.bankDetails.branchName);
  const [paymentNote, setPaymentNote] = useState(vendor.bankDetails.paymentNote || '');
  const [qrCodeUrl, setQrCodeUrl] = useState(vendor.bankDetails.qrCodeUrl || '');

  useEffect(() => {
    setName(vendor.name);
    setTagline(vendor.tagline);
    setDescription(vendor.description);
    setCity(vendor.city);
    setEmail(vendor.email);
    setPhone(vendor.phone);
    setStatus(vendor.status);
    setBankName(vendor.bankDetails.bankName);
    setAccountHolderName(vendor.bankDetails.accountHolderName);
    setAccountNumber(vendor.bankDetails.accountNumber);
    setBranchName(vendor.bankDetails.branchName);
    setPaymentNote(vendor.bankDetails.paymentNote || '');
    setQrCodeUrl(vendor.bankDetails.qrCodeUrl || '');
  }, [vendor]);

  const handleSaveStore = (e: React.FormEvent) => {
    e.preventDefault();
    updateVendorStore(vendor.id, {
      name: name.trim(),
      tagline: tagline.trim(),
      description: description.trim(),
      city: city.trim(),
      email: email.trim(),
      phone: phone.trim(),
      status,
    });
    toast.success('Store profile saved');
  };

  const handleSaveBank = (e: React.FormEvent) => {
    e.preventDefault();
    updateVendorBankDetails(vendor.id, {
      bankName: bankName.trim(),
      accountHolderName: accountHolderName.trim(),
      accountNumber: accountNumber.trim(),
      branchName: branchName.trim(),
      paymentNote: paymentNote.trim(),
      qrCodeUrl: qrCodeUrl || undefined,
    });
    toast.success('Bank & QR payment instructions updated');
  };

  const handleQrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    setQrCodeUrl(dataUrl);
    toast.success('QR image ready — click Save Bank Details');
  };

  return (
    <div className="space-y-8 max-w-4xl">
      {/* Store Profile Form */}
      <form
        onSubmit={handleSaveStore}
        className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5"
      >
        <div className="pb-3 border-b border-zinc-100">
          <h2 className="text-base font-semibold font-display text-zinc-900">
            Store Profile
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Public identity displayed on product pages and store directory.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input label="Store Name" value={name} onChange={(e) => setName(e.target.value)} />
          <Input label="City" value={city} onChange={(e) => setCity(e.target.value)} />
        </div>
        <Input label="Short Tagline" value={tagline} onChange={(e) => setTagline(e.target.value)} />
        <Textarea
          label="Store Description"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Input label="Contact Email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Input label="Phone Number" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <Select
            label="Store Status"
            value={status}
            onChange={(e) => setStatus(e.target.value as VendorStatus)}
          >
            <option value="Active">Active</option>
            <option value="Pending Approval">Pending Approval</option>
            <option value="Suspended">Suspended</option>
          </Select>
        </div>
        <div className="flex justify-end">
          <Button type="submit" size="sm">
            Save Store Profile
          </Button>
        </div>
      </form>

      {/* Bank Account & QR Code Configuration */}
      <form
        onSubmit={handleSaveBank}
        className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5"
      >
        <div className="pb-3 border-b border-zinc-100">
          <h2 className="text-base font-semibold font-display text-zinc-900">
            Bank Transfer &amp; QR Code Settings
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Shown to shoppers at checkout and post-order confirmation for direct NPR transfers.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-6 items-start">
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Bank Name"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                required
              />
              <Input
                label="Branch Name"
                value={branchName}
                onChange={(e) => setBranchName(e.target.value)}
                required
              />
            </div>
            <Input
              label="Account Holder Name"
              value={accountHolderName}
              onChange={(e) => setAccountHolderName(e.target.value)}
              required
            />
            <Input
              label="Account Number"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              required
            />
            <Textarea
              label="Customer Payment Instructions"
              rows={2}
              value={paymentNote}
              onChange={(e) => setPaymentNote(e.target.value)}
            />
            <label className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-xs font-medium text-zinc-800 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Custom Bank QR Image</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleQrUpload}
                className="sr-only"
              />
            </label>
          </div>

          <div className="flex flex-col items-center gap-2">
            <VendorQrCode
              qrCodeUrl={qrCodeUrl || undefined}
              accountNumber={accountNumber || '000000000'}
              vendorName={name}
              bankName={bankName}
              size={156}
            />
            {qrCodeUrl && (
              <button
                type="button"
                onClick={() => setQrCodeUrl('')}
                className="text-xs text-zinc-500 hover:text-red-600"
              >
                Remove custom QR
              </button>
            )}
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-zinc-100">
          <Button type="submit" size="sm">
            Save Bank Details
          </Button>
        </div>
      </form>
    </div>
  );
}
