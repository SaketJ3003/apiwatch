import { useMutation } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { Logo } from '../components/Logo';
import { Button, ButtonLink, Card, ErrorText } from '../components/ui';
import { api } from '../lib/api';
import { type User, useSetUser, useUser } from '../lib/user';

const features = [
  { title: 'Warns you early', text: 'Compares each API with its own usual speed, and tells you when it slows down.' },
  { title: 'Tells you when it fails', text: 'Three failed checks in a row, and you get one clear email. Not ten.' },
  { title: 'Shows what happened', text: 'Every incident has a chart and a timeline, from the first slow reply to the fix.' },
];

export function LandingPage() {
  const { data: user } = useUser();
  const setUser = useSetUser();
  const navigate = useNavigate();
  const tryDemo = useMutation({
    mutationFn: () => api<User>('/auth/demo', { method: 'POST' }),
    onSuccess: (demoUser) => {
      setUser(demoUser);
      navigate('/monitors');
    },
  });

  return (
    <div className="mx-auto flex max-w-295 flex-col gap-10 p-4 pb-12 sm:p-6 sm:pb-16">
      <header className="flex items-center justify-between">
        <Logo />
        {user ? <ButtonLink to="/monitors">Open dashboard</ButtonLink> : <ButtonLink to="/login">Log in</ButtonLink>}
      </header>

      <main className="flex flex-col gap-10">
        <div className="max-w-180">
          <h1 className="text-[40px] leading-[1.05] font-semibold tracking-[-0.045em] sm:text-[60px]">
            Know your API is slowing down before it fails
          </h1>
          <p className="mt-5 max-w-140 text-lg text-quiet">
            APIWatch checks your APIs every minute. It emails you when one goes down, and also when one becomes unusually slow.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button kind="primary" onClick={() => tryDemo.mutate()} disabled={tryDemo.isPending}>
              Try the demo
            </Button>
            <ButtonLink to="/signup">Sign up</ButtonLink>
          </div>
          <p className="mt-3 text-sm text-quiet">
            The demo needs no account. Break a small demo API with one button and watch what happens.
          </p>
          <div className="mt-3">
            <ErrorText error={tryDemo.error} />
          </div>
        </div>

        <img
          src="/dashboard.png"
          width="1440"
          height="924"
          alt="The APIWatch dashboard. The Payments API is slower than usual, and a forecast says when it will pass its limit."
          className="h-auto w-full rounded-card border border-line"
        />

        <div className="grid gap-5 md:grid-cols-3">
          {features.map(({ title, text }) => (
            <Card key={title}>
              <h2 className="text-[19px] font-semibold tracking-[-0.02em]">{title}</h2>
              <p className="mt-2 text-quiet">{text}</p>
            </Card>
          ))}
        </div>
      </main>

      <footer className="text-sm text-quiet">
        <Link to="/status/demo" className="inline-flex min-h-11 items-center underline underline-offset-4">
          See an example status page
        </Link>
      </footer>
    </div>
  );
}
