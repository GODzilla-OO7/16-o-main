// Small inline icon set, drawn on a 24px grid. Colour follows currentColor.
const P = {
  play: <path d="M7 4.5v15l13-7.5z" fill="currentColor" stroke="none" />,
  back: <path d="M15 5l-7 7 7 7" />,
  next: <path d="M9 5l7 7-7 7" />,
  up: <path d="M6 15l6-6 6 6" />,
  down: <path d="M6 9l6 6 6-6" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  home: <path d="M4 11l8-7 8 7v9h-5.5v-6h-5v6H4z" />,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.3 9.4c.2-1.6 1.3-2.4 2.8-2.4 1.6 0 2.8 1 2.8 2.4 0 1.9-2.6 2.1-2.8 4.1M12 16.9v.1" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c.8-4 3.700-6 7.500-6s6.700 2 7.500 6" /></>,
  stats: <path d="M5 20v-7M12 20V4M19 20v-11" />,
  trophy: <><path d="M7.500 4h9v5.500a4.500 4.500 0 01-9 0zM12 14v3.500M8 20h8" /><path d="M7.500 5.500H4c0 3.500 1.200 5 3.700 5.300M16.500 5.500H20c0 3.500-1.200 5-3.700 5.300" /></>,
  globe: <><circle cx="12" cy="12" r="8.500" /><path d="M3.500 12h17M12 3.500c5 5 5 12 0 17M12 3.500c-5 5-5 12 0 17" /></>,
  bolt: <path d="M13.500 3L5 13.500h6L10 21l9-11h-6.200z" fill="currentColor" stroke="none" />,
  calendar: <><rect x="4" y="5.500" width="16" height="14.500" rx="1.500" /><path d="M4 10h16M8.500 3v4M15.500 3v4" /></>,
  medal: <><circle cx="12" cy="15" r="5.500" /><path d="M9 10L6 3h4l2 5 2-5h4l-3 7" /></>,
  friends: <><circle cx="8.500" cy="8.500" r="3.300" /><path d="M2.500 19c.4-3.600 2.700-5.500 6-5.500s5.600 1.900 6 5.500" /><path d="M15 5.600a3.300 3.300 0 010 5.900M17.300 14c2.400.5 3.900 2.200 4.200 5" /></>,
  live: <><circle cx="12" cy="12" r="2.400" fill="currentColor" stroke="none" /><path d="M7.800 16.200a6 6 0 010-8.400M16.200 7.800a6 6 0 010 8.400M4.900 19.100a10 10 0 010-14.200M19.100 4.900a10 10 0 010 14.200" /></>,
  versus: <path d="M4 4l11 11M4 4v3l9.500 9.500M20 4L9 15M20 4v3l-9.500 9.500M6 14l4 4M18 14l-4 4M4 20l3-3M20 20l-3-3" />,
  shirt: <path d="M8.500 4L3 7l2 4.500 2.500-1V20h9v-9.500l2.500 1L21 7l-5.500-3c-.8 1.500-2 2.200-3.500 2.200S9.300 5.500 8.500 4z" />,
  flame: <path d="M12.500 2.500c.6 3.700 5.500 5.700 5.500 11a6 6 0 01-12 0c0-2.300 1-3.900 2.500-5.200.2 1.500.8 2.300 1.700 2.700-.4-3.300.3-6.300 2.300-8.500z" fill="currentColor" stroke="none" />,
  spin: <><path d="M19.500 12a7.500 7.500 0 11-2.300-5.400" /><path d="M19.800 3v4.500h-4.500" /></>,
  lock: <><rect x="5" y="11" width="14" height="9.500" rx="1.500" /><path d="M8.500 11V8a3.500 3.500 0 017 0v3" /></>,
  plane: <path d="M10.500 13.500L3 11.200v-1.800l7.500-1V4.200C10.500 3 11 2.200 12 2.200s1.500.8 1.500 2v4.200l7.500 1v1.800l-7.500 2.300-.4 5 2.400 1.500v1.300L12 20.600l-3.500.7V20l2.400-1.500z" fill="currentColor" stroke="none" />,
  alert: <path d="M12 3.500L2.500 20h19zM12 10v4.500M12 17v.1" />,
  crown: <path d="M3.500 7l4.300 4L12 4.500 16.200 11l4.300-4-1.700 11.500H5.200z" fill="currentColor" stroke="none" />,
  bat: <path d="M20.500 3.500l-5.200 5.200M16.800 10.200L8.500 18.500c-1.200 1.200-3 1.400-3.900.5s-.7-2.700.5-3.900l8.300-8.300z" />,
  ball: <><circle cx="12" cy="12" r="8.500" /><path d="M9 4.200c3.300 4.500 3.300 11 0 15.600M12.500 3.700c3.500 4.700 3.500 12 0 16.600" /></>,
  rupee: <path d="M7 4.500h10M7 9h10M9 4.500c6 0 6 8.500 0 8.500H7.500l7 7" />,
  target: <><circle cx="12" cy="12" r="8.500" /><circle cx="12" cy="12" r="3.500" /><path d="M12 1.500v4M12 18.500v4M1.500 12h4M18.500 12h4" /></>,
  sound: <path d="M4 9.500v5h3.500L12.500 19V5L7.500 9.500zM16 9a4.200 4.200 0 010 6M18.700 6.200a8.200 8.200 0 010 11.600" />,
  mute: <path d="M4 9.500v5h3.500L12.500 19V5L7.500 9.500zM16.500 9.500l5 5M21.500 9.500l-5 5" />,
  eyeoff: <path d="M4 4l16 16M9.500 5.800A9.700 9.700 0 0112 5.500c5 0 8.200 3.700 9.500 6.500a13 13 0 01-2.700 3.700M6.300 7.700A13 13 0 002.500 12c1.300 2.800 4.500 6.500 9.500 6.500 1.500 0 2.900-.3 4-.9" />,
}
export default function Icon({ name, size, style, className = '' }) {
  return (
    <svg className={`ui-icon ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.200"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      style={size ? { width: size, height: size, ...style } : style}>{P[name]}</svg>
  )
}
