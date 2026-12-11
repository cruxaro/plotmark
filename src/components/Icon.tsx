import type { SVGProps } from 'react'

const shapes = {
  garden: <path d="m3 10 9-5 9 5-9 5-9-5Zm0 0v4l9 5 9-5v-4M12 15v4" />,
  progress: <path d="M4 4v16h16M7 15h4v-4h4V8h5" />,
  search: (
    <>
      <circle cx="10.8" cy="10.8" r="5.8" />
      <path d="m15.1 15.1 4.2 4.2" />
    </>
  ),
  pin: <path d="m15 3 6 6-3 1-3 3v4l-2 1-7-7 1-2h4l3-3 1-3Zm-5 12-6 6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="m5 12 4 4L19 6" />,
  left: <path d="m15 6-6 6 6 6" />,
  right: <path d="m9 6 6 6-6 6" />,
  down: <path d="M12 4v15m-6-6 6 6 6-6" />,
  device: <path d="M4 16V5h16v11M2 19h20m-12 0h4" />,
  calendar: <path d="M7 3v4m10-4v4M4 10h16M4 5h16v15H4z" />,
  list: <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />,
  dots: <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="2.8" />,
  edit: <path d="m14 6 4 4m-6 9H5v-4L16 4l4 4-7 7m-8 4 4-1" />,
  trash: <path d="M4 6h16m-10 4v6m4-6v6M6 6l1 14h10l1-14M9 6V3h6v3" />,
  undo: <path d="m8 5-5 5 5 5m-5-5h11a5 5 0 0 1 0 10h-3" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  warning: <path d="M12 8v4m0 4h.01M12 3 2 21h20z" />,
} satisfies Record<string, React.ReactNode>

type IconName = keyof typeof shapes

export function Icon({
  name,
  ...props
}: { name: IconName } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {shapes[name]}
    </svg>
  )
}
