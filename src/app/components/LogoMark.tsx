/**
 * ParkSync logo mark — road-inspired "P" recreated as inline SVG from the
 * approved logo reference. Keep in sync with `public/branding/logo.svg`.
 * Replaceable: swap this file (and the public asset) if an official
 * vector asset is later supplied.
 */
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Road sweep (tail) */}
      <path
        d="M14 4 C30 8, 34 26, 26 44 C22 53, 20 58, 22 62 L34 62 C31 54, 36 40, 42 26 C47 13, 38 4, 24 3 Z"
        fill="#ED4D6E"
      />
      <path
        d="M22 10 C32 15, 33 27, 28 38 C26 43, 25 47, 26 51 L31 51 C30 45, 34 36, 37 27 C40 17, 34 11, 26 9 Z"
        fill="#DB6C79"
      />
      {/* P bowl (cerulean) */}
      <path
        d="M10 2 C10 2, 34 0, 46 8 C58 16, 58 30, 48 38 C40 44, 28 44, 22 44 L22 62 L10 62 Z M22 12 L22 33 C28 33, 36 32, 40 27 C44 22, 42 16, 36 13 C31 11, 25 11, 22 12 Z"
        fill="#086788"
        fillRule="evenodd"
      />
    </svg>
  )
}
