import type { ReactNode } from 'react';
import { useAuth } from '../context/AuthContext';
import { LoginPage } from '../pages/LoginPage';

export function RoleGuard({ children }: { children: ReactNode }) {
  const { session, loading, isAuthorized, signOut } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-brand-bg">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-primary border-t-transparent" />
      </div>
    );
  }

  if (!session) {
    return <LoginPage />;
  }

  if (!isAuthorized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-brand-bg p-6">
        <div className="max-w-md rounded-card bg-brand-card p-8 text-center shadow-sm">
          <h1 className="text-xl font-bold text-brand-text">
            Authorized personnel only
          </h1>
          <p className="mt-2 text-sm text-brand-muted">
            Your account does not have authority or admin permissions to access the
            RoadSafe municipal portal.
          </p>
          <button
            type="button"
            onClick={() => void signOut()}
            className="mt-6 rounded-lg bg-brand-primary px-4 py-2 text-sm font-semibold text-white"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
