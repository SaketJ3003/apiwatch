import { useMutation } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Logo } from '../components/Logo';
import { Button, Card, ErrorText, Field } from '../components/ui';
import { api } from '../lib/api';
import { useSetUser, type User } from '../lib/user';

/** The login and sign-up pages. They differ only in the name field and the words. */
export function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const isSignup = mode === 'signup';
  const setUser = useSetUser();
  const navigate = useNavigate();

  const submit = useMutation({
    mutationFn: (form: object) => api<User>(`/auth/${mode}`, { method: 'POST', body: form }),
    onSuccess: (user) => {
      setUser(user);
      navigate('/monitors');
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    submit.mutate(Object.fromEntries(new FormData(event.currentTarget)));
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-110 flex-col justify-center gap-6 p-4">
      <Link to="/" className="self-start">
        <Logo />
      </Link>
      <Card>
        <h1 className="mb-5 text-[28px] font-semibold tracking-[-0.03em]">{isSignup ? 'Create your account' : 'Log in'}</h1>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {isSignup && <Field id="name" name="name" label="Name" autoComplete="name" required maxLength={80} />}
          <Field id="email" name="email" label="Email" type="email" autoComplete="email" required />
          <Field
            id="password"
            name="password"
            label="Password"
            type="password"
            autoComplete={isSignup ? 'new-password' : 'current-password'}
            hint={isSignup ? 'At least 10 characters' : undefined}
            minLength={isSignup ? 10 : undefined}
            required
          />
          <ErrorText error={submit.error} />
          <Button type="submit" kind="primary" disabled={submit.isPending}>
            {isSignup ? 'Sign up' : 'Log in'}
          </Button>
        </form>
      </Card>
      <p className="text-quiet">
        {isSignup ? 'Already have an account? ' : 'New to APIWatch? '}
        <Link to={isSignup ? '/login' : '/signup'} className="font-medium text-ink underline">
          {isSignup ? 'Log in' : 'Sign up'}
        </Link>
      </p>
    </main>
  );
}
