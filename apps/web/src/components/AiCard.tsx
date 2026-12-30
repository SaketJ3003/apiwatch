import { ButtonLink } from './ui';

/** The dashboard's dark card. It looks the same in light and dark mode. */
export function AiCard({ incidentId, cause }: { incidentId: string; cause: string }) {
  return (
    <section className="flex min-w-0 flex-col justify-between gap-5 rounded-card border border-line bg-[#15171c] p-5 text-white sm:p-7">
      <div>
        <h2 className="text-[#b3b8c4]">AI suggests a likely cause</h2>
        <p className="mt-2.5 text-[23px] leading-tight font-semibold tracking-[-0.025em] break-words">{cause}</p>
      </div>
      <ButtonLink to={`/incidents/${incidentId}`} className="border-white bg-white text-[#15171c]">
        See the evidence
      </ButtonLink>
    </section>
  );
}
