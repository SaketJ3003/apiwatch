import { Navigate, Outlet } from 'react-router';
import { useUser } from '../lib/user';
import { LoadError, Loading } from './ui';

/** Wraps the private pages. Sends visitors who are not logged in to the login page. */
export function RequireLogin() {
  const { data: user, error, isPending, refetch } = useUser();
  if (isPending) return <Loading what="your account" />;
  if (error) return <LoadError what="your account" error={error} retry={refetch} />;
  if (!user) return <Navigate to="/login" replace />;
  return <Outlet />;
}
