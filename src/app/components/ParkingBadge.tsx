/** The blue "P" sign used beside parking information. */
export function ParkingBadge({ className = 'size-12' }: { className?: string }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-[26%] bg-[image:var(--ps-gradient-royal)] font-heading font-extrabold text-white shadow-soft [container-type:size] ${className}`}
      aria-hidden="true"
    >
      <span className="text-[64cqh] leading-none">P</span>
    </span>
  )
}
