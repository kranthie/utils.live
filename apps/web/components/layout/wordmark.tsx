export function Wordmark(): React.ReactElement {
  return (
    <span
      className="inline-flex items-center gap-2.5 text-[1.3rem] font-[750] tracking-[-0.055em] sm:text-2xl"
      dir="ltr"
    >
      <svg aria-hidden="true" viewBox="0 0 32 32" className="size-7 sm:size-8">
        <rect width="32" height="32" rx="9" fill="#4056f5" />
        <path
          d="M8 9.5 14.5 16 8 22.5M17 22.5h7"
          stroke="white"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </svg>
      <span>
        utils<span className="text-primary">.</span>live
      </span>
    </span>
  );
}
