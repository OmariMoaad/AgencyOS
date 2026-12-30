export const Logo = ({ className }: { className?: string }) => (
  <span className={`inline-flex items-center gap-2 font-semibold tracking-tight ${className ?? ""}`}>
    <svg viewBox="0 0 24 24" className="size-6" aria-hidden><rect width="24" height="24" rx="6" fill="#5fc7a2" /><path d="M6 17 L12 6.5 L18 17" fill="none" stroke="#12211b" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /><circle cx="12" cy="15.6" r="1.9" fill="#12211b" /></svg>AgencyOS
  </span>
);
