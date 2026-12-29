import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { useAuthStore } from '@/src/store/useAuthStore';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(4, 'Enter your password'),
});

type LoginValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const navigate = useNavigate();
  const { login, quickLoginAsRole } = useAuthStore();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: 'aarav@sajhabazaar.com.np', password: 'password123' },
  });

  const onSubmit = (data: LoginValues) => {
    const res = login(data.email, data.password);
    if (!res.ok || !res.user) {
      setServerError(res.error || 'Sign in failed');
      return;
    }
    toast.success(`Welcome back, ${res.user.name}`);
    if (res.user.role === 'vendor') navigate('/vendor');
    else if (res.user.role === 'admin') navigate('/admin');
    else navigate('/account');
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14 space-y-6">
      <div className="text-center space-y-1.5">
        <h1 className="text-2xl font-bold font-display text-zinc-900">
          Sign in to SajhaBazaar
        </h1>
        <p className="text-sm text-zinc-500">
          Access your orders, vendor studio, or admin console.
        </p>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4"
      >
        <Input
          label="Email Address"
          type="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <Input
          label="Password"
          type="password"
          error={errors.password?.message}
          {...register('password')}
        />

        {serverError && <p className="text-xs text-red-600">{serverError}</p>}

        <Button type="submit" className="w-full">
          Sign In
        </Button>

        <p className="text-center text-xs text-zinc-500 pt-1">
          New to SajhaBazaar?{' '}
          <Link to="/register" className="text-[#0F5132] font-medium hover:underline">
            Create an account
          </Link>
        </p>
      </form>

      <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-3">
        <p className="text-xs font-semibold text-zinc-700">Quick Demo Access</p>
        <div className="grid grid-cols-1 gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              quickLoginAsRole('customer');
              toast.success('Signed in as Customer (Aarav Shrestha)');
              navigate('/account');
            }}
          >
            Continue as Customer (Aarav)
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              quickLoginAsRole('vendor', 'vnd-1');
              toast.success('Signed in as Vendor (Himalayan Loom Co.)');
              navigate('/vendor');
            }}
          >
            Continue as Vendor (Himalayan Loom)
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              quickLoginAsRole('admin');
              toast.success('Signed in as Admin (Dipesh Karki)');
              navigate('/admin');
            }}
          >
            Continue as Admin (Dipesh Karki)
          </Button>
        </div>
      </div>
    </div>
  );
}
