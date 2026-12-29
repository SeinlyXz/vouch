const paths = {
  left: "m15 6-6 6 6 6",
  right: "m9 6 6 6-6 6",
  down: "m6 9 6 6 6-6",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2",
  calendar: "M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 10h18",
  print: "M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6zM17 11.5h1",
  alert: "M10.5 4a1.7 1.7 0 0 1 3 0l8 14a1.7 1.7 0 0 1-1.5 2.5H4A1.7 1.7 0 0 1 2.5 18zM12 10v4m0 3h.01",
  info: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.2",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6",
  file: "M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h5",
  back: "M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2",
  moon: "M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z",
  check: "m4 12 5 5L20 6",
  plus: "M12 5v14M5 12h14",
  close: "M6 6l12 12M6 18 18 6",
};

export function Icon({ name, size = 18 }: { name: keyof typeof paths; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[name]} />
  </svg>;
}
