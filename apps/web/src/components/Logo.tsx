export function Logo() {
  return (
    <span className="flex items-center gap-2.5 text-[19px] font-semibold tracking-[-0.02em]">
      <svg aria-hidden="true" width="28" height="28" viewBox="0 0 28 28">
        <rect width="28" height="28" rx="9" fill="#2f5bff" />
        <path
          d="M6 15h4l3-7 3 12 2.5-5H22"
          fill="none"
          stroke="#fff"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      APIWatch
    </span>
  );
}
