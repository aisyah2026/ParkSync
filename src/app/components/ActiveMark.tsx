/** Pink bar and dots under the current page, from the approved navigation. */
export function ActiveMark() {
  return (
    <span className="absolute inset-x-0 -bottom-2 flex h-[5px] gap-1" aria-hidden="true">
      <span className="flex-1 rounded-full bg-rose" />
      <span className="w-[5px] rounded-full bg-sky-soft" />
      <span className="w-2 rounded-full bg-sky-soft" />
    </span>
  )
}
