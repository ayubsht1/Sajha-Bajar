import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuthStore } from '@/src/store/useAuthStore';
import { useMarketplaceStore } from '@/src/store/useMarketplaceStore';
import { NEPAL_PROVINCES } from '@/src/data/mockData';
import { Button } from '@/src/components/ui/Button';
import { Input, Select } from '@/src/components/ui/Input';

const profileSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  email: z.string().email('Valid email required'),
  phone: z.string().min(8, 'Valid mobile number required'),
});

const addressSchema = z.object({
  label: z.string().min(1, 'Label required'),
  fullName: z.string().min(2, 'Recipient name required'),
  phone: z.string().min(8, 'Phone required'),
  province: z.string().min(2),
  district: z.string().min(2, 'District required'),
  city: z.string().min(2, 'City required'),
  streetAddress: z.string().min(4, 'Street address required'),
  postalCode: z.string().optional(),
});

export function AccountProfilePage() {
  const { currentUser, updateProfile } = useAuthStore();
  const { addresses, addAddress, deleteAddress, setDefaultAddress } =
    useMarketplaceStore();
  const [showAddForm, setShowAddForm] = useState(false);

  const userAddresses = currentUser
    ? addresses.filter((a) => a.userId === currentUser.id)
    : [];

  const profileForm = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: currentUser?.name || '',
      email: currentUser?.email || '',
      phone: currentUser?.phone || '',
    },
  });

  const addrForm = useForm({
    resolver: zodResolver(addressSchema),
    defaultValues: {
      label: 'Home',
      fullName: currentUser?.name || '',
      phone: currentUser?.phone || '',
      province: 'Bagmati Province',
      district: 'Kathmandu',
      city: 'Kathmandu',
      streetAddress: '',
      postalCode: '',
    },
  });

  const onSaveProfile = (data: z.infer<typeof profileSchema>) => {
    updateProfile(data);
    toast.success('Profile updated');
  };

  const onAddAddress = (data: z.infer<typeof addressSchema>) => {
    if (!currentUser) return;
    addAddress({
      ...data,
      userId: currentUser.id,
      isDefault: userAddresses.length === 0,
    });
    addrForm.reset();
    setShowAddForm(false);
    toast.success('Delivery address saved');
  };

  return (
    <div className="space-y-8">
      {/* Profile Details */}
      <form
        onSubmit={profileForm.handleSubmit(onSaveProfile)}
        className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5"
      >
        <div className="pb-3 border-b border-zinc-100">
          <h2 className="text-base font-semibold font-display text-zinc-900">
            Personal Details
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Used automatically during multi-vendor checkout and delivery contact.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Input
            label="Full Name"
            error={profileForm.formState.errors.name?.message}
            {...profileForm.register('name')}
          />
          <Input
            label="Email Address"
            type="email"
            error={profileForm.formState.errors.email?.message}
            {...profileForm.register('email')}
          />
          <Input
            label="Mobile Number"
            error={profileForm.formState.errors.phone?.message}
            {...profileForm.register('phone')}
          />
        </div>

        <div className="flex justify-end">
          <Button type="submit" size="sm">
            Save Changes
          </Button>
        </div>
      </form>

      {/* Saved Addresses */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold font-display text-zinc-900">
              Delivery Addresses
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Manage shipping addresses across Nepal.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowAddForm((v) => !v)}
          >
            <Plus className="w-4 h-4" />
            <span>{showAddForm ? 'Cancel' : 'Add Address'}</span>
          </Button>
        </div>

        {showAddForm && (
          <form
            onSubmit={addrForm.handleSubmit(onAddAddress)}
            className="bg-white border border-zinc-200 rounded-xl p-5 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input label="Label (Home / Office)" {...addrForm.register('label')} />
              <Input label="Recipient Name" {...addrForm.register('fullName')} />
              <Input label="Phone" {...addrForm.register('phone')} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Select label="Province" {...addrForm.register('province')}>
                {NEPAL_PROVINCES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </Select>
              <Input label="District" {...addrForm.register('district')} />
              <Input label="City" {...addrForm.register('city')} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <Input label="Street Address & Ward" {...addrForm.register('streetAddress')} />
              </div>
              <Input label="Postal Code" {...addrForm.register('postalCode')} />
            </div>
            <div className="flex justify-end">
              <Button type="submit" size="sm">
                Save Address
              </Button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {userAddresses.map((addr) => (
            <div
              key={addr.id}
              className="bg-white border border-zinc-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-1 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-zinc-900">{addr.label}</span>
                  {addr.isDefault && (
                    <span className="text-xs font-medium text-[#0F5132]">
                      Default
                    </span>
                  )}
                </div>
                <p className="text-zinc-700">{addr.fullName}</p>
                <p className="text-zinc-600 text-xs">{addr.streetAddress}</p>
                <p className="text-zinc-500 text-xs">
                  {addr.city}, {addr.district}, {addr.province}
                </p>
                <p className="text-zinc-500 font-mono text-xs pt-1">{addr.phone}</p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-zinc-100">
                {!addr.isDefault ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentUser) return;
                      setDefaultAddress(currentUser.id, addr.id);
                      toast.success('Default address updated');
                    }}
                    className="text-xs font-medium text-[#0F5132] hover:underline"
                  >
                    Set as default
                  </button>
                ) : (
                  <span className="text-xs text-zinc-400">Primary delivery</span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    deleteAddress(addr.id);
                    toast.success('Address removed');
                  }}
                  className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-red-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
