import { since } from '../lib/format';
import type { Monitor } from '../lib/monitors';

type Words = { style: string; title: string; big: string; small: string };

/** Picks the most useful fact for the monitor's state. */
function choose(monitor: Monitor): Words {
  const { state, latestMs, normalMs, limitMs, forecastMinutes, failed24h, uptime24h } = monitor;

  if (state === 'DOWN') {
    return {
      style: 'bg-down text-white',
      title: 'Down for',
      big: monitor.downSince ? since(monitor.downSince) : 'a moment',
      small: `${monitor.failedChecks} failed checks since it began`,
    };
  }
  if (state === 'SLOW') {
    const style = 'bg-slow text-on-slow';
    if (forecastMinutes !== null) {
      return {
        style,
        title: 'Passes your limit in about',
        big: forecastMinutes < 90 ? `${forecastMinutes} min` : `${Math.round(forecastMinutes / 60)} h`,
        small: 'if it keeps slowing at this pace',
      };
    }
    const isOverLimit = latestMs !== null && latestMs > limitMs;
    return {
      style,
      title: 'Slower than usual',
      big: latestMs && normalMs ? `${(latestMs / normalMs).toFixed(1)}x` : 'Slow',
      small: isOverLimit ? `over your limit of ${limitMs} ms` : `still under your limit of ${limitMs} ms`,
    };
  }
  if (state === 'PAUSED') {
    return { style: 'bg-card', title: 'Checks are', big: 'Paused', small: 'Resume the monitor to check it again' };
  }
  if (state === 'PENDING') {
    return { style: 'bg-card', title: 'First result', big: 'Soon', small: 'Waiting for a check to succeed' };
  }
  return {
    style: 'bg-primary text-white',
    title: 'Uptime, last 24 hours',
    big: uptime24h === null ? 'No data' : `${uptime24h}%`,
    small: failed24h === 0 ? 'no failed checks' : `${failed24h} failed ${failed24h === 1 ? 'check' : 'checks'}`,
  };
}

export function StatusCard({ monitor }: { monitor: Monitor }) {
  const { style, title, big, small } = choose(monitor);
  return (
    <section className={`flex min-h-52 flex-auto flex-col justify-between gap-5 rounded-card px-6.5 py-6 ${style}`}>
      <h2 className="text-[17px] font-medium">{title}</h2>
      <div>
        <div className="big-number">{big}</div>
        <div className="mt-1.5">{small}</div>
      </div>
    </section>
  );
}
