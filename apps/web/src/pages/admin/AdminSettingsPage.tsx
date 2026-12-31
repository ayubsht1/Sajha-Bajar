import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useMarketplaceStore } from '@/src/store/useMarketplaceStore';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';
import { marketplaceService } from '@/src/services/marketplaceService';

export function AdminSettingsPage() {
  const { settings } = useMarketplaceStore();
  const [form, setForm] = useState(settings);
  useEffect(() => {
    marketplaceService.getAdminSettings().then((row) => setForm(row)).catch(() => toast.error('Could not load platform settings.'));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const saved = await marketplaceService.updateAdminSettings({
      ...form,
      defaultCommissionRate: Number(form.defaultCommissionRate) || 0,
      defaultShippingFee: Number(form.defaultShippingFee) || 0,
      freeShippingThreshold: Number(form.freeShippingThreshold) || 0,
      });
      setForm(saved);
      toast.success('Platform settings saved');
    } catch (error: any) {
      toast.error(error?.response?.data?.error?.message || 'Could not save platform settings.');
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-3xl bg-white border border-zinc-200 rounded-xl p-6 space-y-6"
    >
      <div className="pb-3 border-b border-zinc-100">
        <h2 className="text-base font-semibold font-display text-zinc-900">
          Platform &amp; Commission Configuration
        </h2>
        <p className="text-xs text-zinc-500 mt-0.5">
          Defaults apply to new vendor orders and storefront display across SajhaBazaar.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          label="Platform Name"
          value={form.platformName}
          onChange={(e) => setForm({ ...form, platformName: e.target.value })}
        />
        <Input
          label="Support Email"
          type="email"
          value={form.supportEmail}
          onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Input
          label="Default Commission (%)"
          type="number"
          min={0}
          max={50}
          step={0.5}
          value={form.defaultCommissionRate}
          onChange={(e) =>
            setForm({ ...form, defaultCommissionRate: Number(e.target.value) })
          }
        />
        <Input
          label="Shipping Fee / Vendor (NPR)"
          type="number"
          min={0}
          value={form.defaultShippingFee}
          onChange={(e) =>
            setForm({ ...form, defaultShippingFee: Number(e.target.value) })
          }
        />
        <Input
          label="Free Shipping Over (NPR)"
          type="number"
          min={0}
          value={form.freeShippingThreshold}
          onChange={(e) =>
            setForm({ ...form, freeShippingThreshold: Number(e.target.value) })
          }
        />
      </div>

      <div className="space-y-3 pt-2 border-t border-zinc-100">
        <Input
          label="Top Announcement Bar Copy"
          value={form.announcementText}
          onChange={(e) => setForm({ ...form, announcementText: e.target.value })}
        />
        <label className="flex items-center gap-2.5 text-sm text-zinc-700">
          <input
            type="checkbox"
            checked={form.showAnnouncement}
            onChange={(e) =>
              setForm({ ...form, showAnnouncement: e.target.checked })
            }
            className="rounded border-zinc-300 text-[#0F5132]"
          />
          <span>Display announcement bar on storefront</span>
        </label>
        <label className="flex items-center gap-2.5 text-sm text-zinc-700">
          <input
            type="checkbox"
            checked={form.allowNewVendorRegistrations}
            onChange={(e) =>
              setForm({ ...form, allowNewVendorRegistrations: e.target.checked })
            }
            className="rounded border-zinc-300 text-[#0F5132]"
          />
          <span>Allow new vendor onboarding applications</span>
        </label>
      </div>

      <div className="flex justify-end pt-2 border-t border-zinc-100">
        <Button type="submit">Save Platform Settings</Button>
      </div>
    </form>
  );
}
