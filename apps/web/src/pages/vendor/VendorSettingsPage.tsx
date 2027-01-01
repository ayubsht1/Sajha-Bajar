import React, { useState, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Upload } from 'lucide-react';
import { toast } from 'sonner';
import type { Vendor, VendorStatus } from '@/src/types';
import { Button } from '@/src/components/ui/Button';
import { Input, Select, Textarea } from '@/src/components/ui/Input';
import { VendorQrCode } from '@/src/components/shared/VendorQrCode';
import { marketplaceService } from '@/src/services/marketplaceService';

export function VendorSettingsPage() {
  const { vendor } = useOutletContext<{ vendor: Vendor }>();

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
  const [paymentsEnabled, setPaymentsEnabled] = useState(vendor.bankDetails.enabled ?? false);
  const [savingBank, setSavingBank] = useState(false);

  useEffect(() => {
    Promise.all([marketplaceService.getVendorStore(), marketplaceService.getVendorBankDetails()])
      .then(([row, bank]) => {
        setName(row.name);
        setTagline(row.tagline);
        setDescription(row.description);
        setCity(row.city);
        setEmail(row.email);
        setPhone(row.phone);
        if (bank) {
          setBankName(bank.bankName);
          setAccountHolderName(bank.accountHolderName);
          setAccountNumber(bank.accountNumber);
          setBranchName(bank.branchName);
          setPaymentNote(bank.paymentNote || '');
          setQrCodeUrl(bank.qrCodeUrl || '');
          setPaymentsEnabled(bank.enabled);
        }
      }).catch(() => toast.error('Could not load vendor settings.'));
  }, []);

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await marketplaceService.updateVendorStore({
        name: name.trim(),
        tagline: tagline.trim(),
        description: description.trim(),
        city: city.trim(),
        email: email.trim(),
        phone: phone.trim(),
      });
      toast.success('Store profile saved');
    } catch (error: any) {
      toast.error(error?.response?.data?.error?.message || 'Could not save store.');
    }
  };

  const saveBankDetails = async () => {
    setSavingBank(true);
    try {
      const bank = await marketplaceService.updateVendorBankDetails({
        bankName: bankName.trim(),
        accountHolderName: accountHolderName.trim(),
        accountNumber: accountNumber.trim(),
        branchName: branchName.trim(),
        paymentNote: paymentNote.trim() || null,
        enabled: paymentsEnabled,
      });
      setPaymentsEnabled(bank.enabled);
      toast.success('Bank transfer settings saved');
    } catch (error: any) {
      toast.error(error?.response?.data?.error?.message || 'Could not save bank details.');
      throw error;
    } finally {
      setSavingBank(false);
    }
  };

  const handleSaveBank = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveBankDetails();
    } catch {
      // The save helper already reports the API error.
    }
  };

  const handleQrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      toast.error('Upload a PNG, JPEG, or WebP QR image no larger than 5 MB.');
      return;
    }
    try {
      if (!bankName.trim() || !accountHolderName.trim() || !accountNumber.trim() || !branchName.trim()) {
        toast.error('Save complete bank details before uploading a QR code.');
        return;
      }
      await marketplaceService.updateVendorBankDetails({
        bankName: bankName.trim(),
        accountHolderName: accountHolderName.trim(),
        accountNumber: accountNumber.trim(),
        branchName: branchName.trim(),
        paymentNote: paymentNote.trim() || null,
        enabled: paymentsEnabled,
      });
      const uploaded = await marketplaceService.uploadVendorBankQr(file);
      setQrCodeUrl(uploaded.qrCodeUrl);
      toast.success('Bank QR code uploaded');
    } catch (error: any) {
      toast.error(error?.response?.data?.error?.message || 'Could not upload bank QR code.');
    } finally {
      e.target.value = '';
    }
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
        <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700">
          <input
            type="checkbox"
            checked={paymentsEnabled}
            onChange={(e) => setPaymentsEnabled(e.target.checked)}
            className="accent-[#0F5132]"
          />
          Enable bank transfer payments
        </label>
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
                accept="image/png,image/jpeg,image/webp"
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
                onClick={async () => {
                  try {
                    await marketplaceService.removeVendorBankQr();
                    setQrCodeUrl('');
                    toast.success('Bank QR code removed');
                  } catch (error: any) {
                    toast.error(error?.response?.data?.error?.message || 'Could not remove bank QR code.');
                  }
                }}
                className="text-xs text-zinc-500 hover:text-red-600"
              >
                Remove custom QR
              </button>
            )}
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-zinc-100">
          <Button type="submit" size="sm" loading={savingBank}>
            Save Bank Details
          </Button>
        </div>
      </form>
    </div>
  );
}
