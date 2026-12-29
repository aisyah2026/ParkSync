/** The approved ParkSync mark on its own. Replace `public/branding/logo-mark.svg` to change it. */
export function LogoMark({ size = 32 }: { size?: number }) {
  return <img src="/branding/logo-mark.svg" width={size} height={size} alt="" />
}
