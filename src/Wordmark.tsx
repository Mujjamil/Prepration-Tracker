// Custom capitals on a 32-unit cap height. Each entry pairs the ink width
// with a filled outline so the diagonal cuts scale with the lettering.
const letters = {
  P: [26, "M0 0H15a11 11 0 0 1 0 22H5V32H0V17H15a6 6 0 0 0 0-12H5Z"],
  R: [28, "M0 0H15a11 11 0 0 1 2 21.82L28 32H21L5 17H15a6 6 0 0 0 0-12H5ZM0 11L5 16V32H0Z"],
  E: [24, "M0 0H24L19 5H0ZM0 13.5H22L17 18.5H5V27H24L19 32H0Z"],
  A: [30, "M0 32L10 10L13 16L5.7 32ZM12 6L15 0L30 32H24.3Z"],
  T: [30, "M0 5L5 0H30L25 5H17.5V32H12.5V5Z"],
  I: [5, "M0 0H5V32H0Z"],
  O: [33, "M0 16a16.5 16 0 1 0 33 0a16.5 16 0 1 0-33 0M5 16a11.5 11 0 1 0 23 0a11.5 11 0 1 0-23 0"],
  N: [28, "M0 32V0H5L23 24V0H28V32H23L5 8V32Z"],
  C: [28, "M28 0L23 5H16a11 11 0 0 0 0 22H28L23 32H16a16 16 0 0 1 0-32Z"],
  K: [27, "M0 0H5V32H0ZM6 16L20 0H27L12 16L27 32H20Z"],
  " ": [10, ""],
} as const;

const name = "Prepration Tracker";
let advance = 0;
const glyphs = Array.from(name.toUpperCase(), (letter, index) => {
  const [width, path] = letters[letter as keyof typeof letters];
  const x = advance;
  advance += width + 5;
  return path && <path key={index} transform={`translate(${x})`} d={path} />;
});

export default function Wordmark() {
  return (
    <svg
      className="wordmark"
      viewBox={`-1 -1 ${advance - 3} 34`}
      role="img"
      aria-label={name}
      fill="currentColor"
      fillRule="evenodd"
    >
      {glyphs}
    </svg>
  );
}
