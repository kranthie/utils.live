export function Wordmark(): React.ReactElement {
  return (
    <span
      className="inline-flex items-center gap-2 text-[1.32rem] font-[735] tracking-[-0.055em] sm:text-[1.45rem]"
      dir="ltr"
    >
      <svg aria-hidden="true" viewBox="0 0 36 36" className="size-7 sm:size-8">
        <rect width="36" height="36" rx="9" fill="#00695c" />
        <path
          d="m8 10 8 8-8 8"
          fill="none"
          stroke="#fff"
          strokeWidth="3.8"
          strokeLinejoin="round"
        />
        <path d="M18 24h10" stroke="#ff9254" strokeWidth="3.8" />
      </svg>
      <span>
        utils<span className="text-primary">.live</span>
      </span>
    </span>
  );
}
