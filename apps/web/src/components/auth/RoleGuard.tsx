import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/src/store/useAuthStore';

export function RoleGuard({ roles }: { roles: Array<'customer' | 'vendor' | 'admin'> }) {
  const { currentUser, isAuthenticated, initializing } = useAuthStore();
  const location = useLocation();

  if (initializing) {
    return (
      <div className="min-h-[40vh] flex items-center justify-center text-sm text-zinc-500">
        Checking your session...
      </div>
    );
  }
  if (!isAuthenticated || !currentUser) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (!roles.includes(currentUser.role)) {
    return <Navigate to="/" replace />;
  }
  return <Outlet />;
}
