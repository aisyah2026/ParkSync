/** The credit that the licence of the map outlines (ODbL) asks for, with links to both sources. */
export function MapCredit() {
  const link = 'pointer-events-auto font-semibold underline decoration-royal/40 underline-offset-2 hover:text-royal-deep'
  return (
    <span>
      Map outlines © <a className={link} href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>, <a className={link} href="https://docs.overturemaps.org/attribution/" target="_blank" rel="noreferrer">Overture Maps</a>
    </span>
  )
}
