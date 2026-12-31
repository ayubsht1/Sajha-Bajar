import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Building2, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useCartStore } from '@/src/store/useCartStore';
import { useAuthStore } from '@/src/store/useAuthStore';
import type { Address } from '@/src/types';
import { NEPAL_PROVINCES } from '@/src/data/mockData';
import { formatNPR } from '@/src/lib/utils';
import { Button } from '@/src/components/ui/Button';
import { Input, Select, Textarea } from '@/src/components/ui/Input';
import { EmptyState } from '@/src/components/ui/States';
import { CheckoutSummary } from '@/src/components/shared/CheckoutSummary';
import { marketplaceService } from '@/src/services/marketplaceService';

const checkoutSchema = z.object({
  fullName: z.string().min(2, 'Full name is required'),
  email: z.string().email('Enter a valid email address'),
  phone: z.string().min(8, 'Enter a valid mobile number'),
  province: z.string().min(2, 'Select a province'),
  district: z.string().min(2, 'District is required'),
  city: z.string().min(2, 'City or municipality is required'),
  streetAddress: z.string().min(5, 'Street address and ward are required'),
  postalCode: z.string().optional(),
  label: z.string().default('Home'),
  notes: z.string().optional(),
});

type CheckoutValues = z.infer<typeof checkoutSchema>;

export function CheckoutPage() {
  const navigate = useNavigate();
  const { items, serverCart, refreshCart, clearCart } = useCartStore();
  const { currentUser } = useAuthStore();
  const [userAddresses, setUserAddresses] = useState<Address[]>([]);
  useEffect(() => {
    void refreshCart();
    if (currentUser) {
      marketplaceService.listAddresses().then((rows: any[]) => {
        setUserAddresses(rows.map((row) => ({
          id: row.id,
          userId: row.userId,
          label: row.label,
          fullName: row.fullName,
          phone: row.phone,
          province: row.province,
          district: row.district,
          city: row.city,
          streetAddress: row.streetAddress,
          postalCode: row.postalCode ?? undefined,
          isDefault: row.isDefault,
        })));
      }).catch(() => undefined);
    }
  }, [currentUser, refreshCart]);
  const defaultAddress =
    userAddresses.find((a) => a.isDefault) || userAddresses[0];

  const [selectedAddressId, setSelectedAddressId] = useState<string>(
    defaultAddress?.id || 'new'
  );
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<CheckoutValues>({
    resolver: zodResolver(checkoutSchema) as any,
    defaultValues: {
      fullName: defaultAddress?.fullName || currentUser?.name || '',
      email: currentUser?.email || '',
      phone: defaultAddress?.phone || currentUser?.phone || '',
      province: defaultAddress?.province || 'Bagmati Province',
      district: defaultAddress?.district || 'Lalitpur',
      city: defaultAddress?.city || 'Patan',
      streetAddress: defaultAddress?.streetAddress || '',
      postalCode: defaultAddress?.postalCode || '',
      label: defaultAddress?.label || 'Home',
      notes: '',
    },
  });

  useEffect(() => {
    if (selectedAddressId === 'new') return;
    const addr = userAddresses.find((a) => a.id === selectedAddressId);
    if (!addr) return;
    setValue('fullName', addr.fullName);
    setValue('phone', addr.phone);
    setValue('province', addr.province);
    setValue('district', addr.district);
    setValue('city', addr.city);
    setValue('streetAddress', addr.streetAddress);
    setValue('postalCode', addr.postalCode || '');
    setValue('label', addr.label);
  }, [selectedAddressId, setValue]);

  if (items.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16">
        <EmptyState
          title="Nothing to check out yet"
          description="Add items from one or more stores to place a multi-vendor order."
          actionLabel="Shop Catalog"
          onAction={() => navigate('/products')}
        />
      </div>
    );
  }

  const onSubmit = async (data: CheckoutValues) => {
    setSubmitting(true);
    try {
      let addressId = selectedAddressId;
      if (selectedAddressId === 'new') {
        const created = await marketplaceService.createAddress({
          label: data.label || 'Delivery',
          fullName: data.fullName,
          phone: data.phone,
          province: data.province,
          district: data.district,
          city: data.city,
          streetAddress: data.streetAddress,
          postalCode: data.postalCode,
          isDefault: true,
        });
        addressId = created.id;
      }
      const parentOrder = await marketplaceService.checkout(addressId, data.notes);
      await clearCart();
      toast.success(`Order ${parentOrder.orderNumber} placed.`);
      navigate(`/order-confirmation/${parentOrder.id}`);
    } catch (error: any) {
      toast.error(error?.response?.data?.error?.message || 'Could not place the order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="pb-5 border-b border-zinc-200">
        <h1 className="text-3xl font-bold font-display text-zinc-900">Checkout</h1>
        <p className="text-sm text-zinc-500 mt-1">
          Manual bank transfer checkout — no online payment gateway required.
        </p>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
      >
        <div className="lg:col-span-7 space-y-6">
          {/* Contact & Saved Address */}
          <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
            <h2 className="text-base font-semibold font-display text-zinc-900">
              1. Customer &amp; Delivery Address
            </h2>

            {userAddresses.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-zinc-500">Saved Addresses</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {userAddresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => setSelectedAddressId(addr.id)}
                      className={`text-left p-3 rounded-lg border text-xs transition-colors ${
                        selectedAddressId === addr.id
                          ? 'border-[#0F5132] bg-[#ECFDF5]/60'
                          : 'border-zinc-200 hover:border-zinc-300'
                      }`}
                    >
                      <p className="font-semibold text-zinc-900">{addr.label}</p>
                      <p className="text-zinc-600 mt-0.5 line-clamp-1">
                        {addr.streetAddress}
                      </p>
                      <p className="text-zinc-500">
                        {addr.city}, {addr.district}
                      </p>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAddressId('new');
                      setValue('streetAddress', '');
                      setValue('label', 'New Address');
                    }}
                    className={`text-left p-3 rounded-lg border border-dashed text-xs transition-colors flex items-center justify-center font-medium ${
                      selectedAddressId === 'new'
                        ? 'border-[#0F5132] text-[#0F5132] bg-[#ECFDF5]/40'
                        : 'border-zinc-300 text-zinc-600 hover:border-zinc-400'
                    }`}
                  >
                    + Use Another Address
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Full Name"
                error={errors.fullName?.message}
                {...register('fullName')}
              />
              <Input
                label="Mobile Number"
                placeholder="98XXXXXXXX"
                error={errors.phone?.message}
                {...register('phone')}
              />
            </div>

            <Input
              label="Email Address"
              type="email"
              error={errors.email?.message}
              {...register('email')}
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Select
                label="Province"
                error={errors.province?.message}
                {...register('province')}
              >
                {NEPAL_PROVINCES.map((prov) => (
                  <option key={prov} value={prov}>
                    {prov}
                  </option>
                ))}
              </Select>
              <Input
                label="District"
                error={errors.district?.message}
                {...register('district')}
              />
              <Input
                label="City / Municipality"
                error={errors.city?.message}
                {...register('city')}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <Input
                  label="Street Address / Ward / Landmark"
                  placeholder="e.g. Jhamsikhel Road, Ward 3"
                  error={errors.streetAddress?.message}
                  {...register('streetAddress')}
                />
              </div>
              <Input
                label="Postal Code (Optional)"
                placeholder="44700"
                {...register('postalCode')}
              />
            </div>

            <Textarea
              label="Delivery Instructions (Optional)"
              placeholder="Call before arriving, gate code, preferred timing..."
              rows={2}
              {...register('notes')}
            />
          </div>

          {/* Manual Bank Transfer Method Preview */}
          <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold font-display text-zinc-900">
                  2. Manual Bank Transfer Payment
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  No gateway fees. You will receive each store’s bank account details and QR code on the next screen.
                </p>
              </div>
              <Building2 className="w-5 h-5 text-[#0F5132] shrink-0" />
            </div>

            <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-lg overflow-hidden">
              {(serverCart?.vendors ?? []).map((vendor: any) => (
                <div
                  key={vendor.vendorId}
                  className="p-3.5 flex flex-wrap items-center justify-between gap-3 bg-zinc-50/60"
                >
                  <div className="text-xs">
                    <p className="font-semibold text-zinc-900">{vendor.vendorName}</p>
                    <p className="text-zinc-500">Payment instructions appear after checkout</p>
                  </div>
                  <p className="text-sm font-semibold font-mono tabular-nums text-zinc-900">
                    {formatNPR(vendor.total)}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex items-start gap-2.5 text-xs text-zinc-600 pt-1">
              <ShieldCheck className="w-4 h-4 text-[#0F5132] shrink-0 mt-0.5" />
              <p>
                After placing your order, upload each payment screenshot and reference number. Stores manually verify every transfer before shipping.
              </p>
            </div>
          </div>
        </div>

        {/* Summary & Place Order */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
          <CheckoutSummary items={items} serverCart={serverCart} />
          <Button type="submit" size="lg" className="w-full" loading={submitting}>
            Place Order &amp; View Bank Details
          </Button>
        </div>
      </form>
    </div>
  );
}
