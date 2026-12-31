import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { useAuthStore } from '@/src/store/useAuthStore';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';

const registerSchema = z.object({
  name: z.string().min(2, 'Full name is required'),
  email: z.string().email('Enter a valid email address'),
  phone: z.string().min(8, 'Enter a valid Nepalese mobile number'),
  password: z.string().min(10, 'Password must be at least 10 characters').max(128),
});

type RegisterValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const navigate = useNavigate();
  const { register: registerUser } = useAuthStore();
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (data: RegisterValues) => {
    setSubmitting(true);
    setServerError(null);
    const res = await registerUser(data);
    setSubmitting(false);
    if (!res.ok) {
      setServerError(res.error || 'Could not create account');
      return;
    }
    toast.success('Account created! Welcome to SajhaBazaar.');
    navigate('/account');
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14 space-y-6">
      <div className="text-center space-y-1.5">
        <h1 className="text-2xl font-bold font-display text-zinc-900">
          Create your account
        </h1>
        <p className="text-sm text-zinc-500">
          Save delivery addresses, upload payment proofs, and track every order.
        </p>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4"
      >
        <Input
          label="Full Name"
          placeholder="e.g. Pratiksha Lama"
          error={errors.name?.message}
          {...register('name')}
        />
        <Input
          label="Email Address"
          type="email"
          placeholder="you@example.com.np"
          error={errors.email?.message}
          {...register('email')}
        />
        <Input
          label="Mobile Number"
          placeholder="98XXXXXXXX"
          error={errors.phone?.message}
          {...register('phone')}
        />
        <Input
          label="Password"
          type="password"
          error={errors.password?.message}
          {...register('password')}
        />

        {serverError && <p className="text-xs text-red-600">{serverError}</p>}

        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? 'Creating account...' : 'Create Account'}
        </Button>

        <p className="text-center text-xs text-zinc-500 pt-1">
          Already have an account?{' '}
          <Link to="/login" className="text-[#0F5132] font-medium hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </div>
  );
}
