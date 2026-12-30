import { useMutation } from '@tanstack/react-query';
import { Button, PageTitle } from '../components/ui';
import { api } from '../lib/api';
import { useSetUser, useUser } from '../lib/user';

export function MonitorsPage() {
  const { data: user } = useUser();
  const setUser = useSetUser();
  const logout = useMutation({
    mutationFn: () => api<void>('/auth/logout', { method: 'POST' }),
    onSuccess: () => setUser(null),
  });
  return (
    <main className="mx-auto max-w-295 p-4">
      <PageTitle title="Monitors" actions={<Button onClick={() => logout.mutate()}>Log out</Button>}>
        Logged in as {user?.name}
      </PageTitle>
    </main>
  );
}
