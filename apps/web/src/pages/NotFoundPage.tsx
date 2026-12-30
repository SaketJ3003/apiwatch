import { ButtonLink } from '../components/ui';

export function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-110 flex-col items-start justify-center gap-4 p-4">
      <h1 className="text-[30px] font-semibold tracking-[-0.035em]">There's nothing here</h1>
      <p className="text-quiet">The address may have a typing mistake, or the page was removed.</p>
      <ButtonLink to="/">Go to the start page</ButtonLink>
    </main>
  );
}
