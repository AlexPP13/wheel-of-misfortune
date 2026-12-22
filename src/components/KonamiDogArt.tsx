// Original SVG artwork. The hats share the same perch above the pup's forehead.
const hats = {
  jester: (
    <g>
      <path d="M37 33C30 26 23 25 15 31c2-13 12-19 27-9C42 11 50 7 59 8c-5 6-5 12-1 16 11-11 23-8 29 1-8-2-15 2-18 12Z" fill="#ad4967" />
      <path d="M42 22C42 11 50 7 59 8c-5 6-5 12-1 16l-7 11-14-2Z" fill="#649b8c" />
      <path d="M37 32q17-3 33 4l-3 7q-17-7-31-3Z" fill="#ffd675" />
      <circle cx="14" cy="32" r="4" fill="#ffd675" />
      <circle cx="59" cy="8" r="4" fill="#ffd675" />
      <circle cx="88" cy="26" r="4" fill="#ffd675" />
    </g>
  ),
  duck: (
    <g>
      <path d="M31 34c3-8 13-9 24-8 9 1 16-2 23-6-2 10-7 19-17 22-12 4-25 1-30-8Z" fill="#ffd675" />
      <path d="M32 29c-4-1-8-2-12-1 0 6 6 8 13 7" fill="#ee9861" />
      <path d="M29 29c-2-9 3-16 11-16 9 0 14 7 12 16l-3 4" fill="#ffd675" />
      <circle cx="37" cy="24" r="2" fill="#38231f" stroke="none" />
      <path d="M56 32q7 2 13-2" fill="none" stroke="#ad642d" />
    </g>
  ),
  magician: (
    <g transform="rotate(-9 53 34)">
      <path d="M36 33 32 12q-1-5 5-6l27-1q6 0 5 5l-3 23Z" fill="#503955" />
      <path d="m35 23 32-1-1 11-30 1Z" fill="#ad4967" />
      <ellipse cx="52" cy="35" rx="26" ry="5" fill="#503955" />
      <path d="m73 23 3-6 2 6 6 3-6 2-2 6-3-6-6-2Z" fill="#ffd675" />
      <path d="m39 12 1 7" stroke="#b48eaf" />
    </g>
  ),
  party: (
    <g transform="rotate(12 53 33)">
      <path d="M34 34 49 9q2-4 5 0l16 25q-17 10-36 0Z" fill="#649b8c" />
      <path d="m44 19 14-3 5 8-24 4Z" fill="#ffe1a1" stroke="none" />
      <path d="M36 33q16 4 32 0" fill="none" stroke="#ffe1a1" />
      <path d="M47 8c-4-2-2-8 2-6 2-4 7-2 7 2 5 1 4 6 0 7-2 3-8 2-9-3Z" fill="#ed8595" />
    </g>
  ),
}

const dogHats = Object.values(hats)

function KonamiDogArt({ costumeIndex }: { costumeIndex: number }) {
  return (
    <svg viewBox="0 -4 180 132" focusable="false">
      <ellipse cx="89" cy="121" rx="66" ry="5" fill="#24120f" opacity=".27" />
      <g stroke="#38231f" strokeWidth="2.7" strokeLinejoin="round" strokeLinecap="round">
        <path
          className="konami-dog-tail"
          d="M139 82c10-1 18-7 18-17 0-5-3-8-6-8 5-5 15-3 19 5 6 13-3 28-23 32Z"
          fill="#dc9255"
        />
        <g fill="#b46b3e">
          <path className="konami-dog-paw konami-dog-paw-alt" d="M84 94q4 13-5 19c-6-1-10 2-9 6h14q9-4 12-21Z" />
          <path className="konami-dog-paw" d="M127 94q17 8 11 19c-6 0-8 3-7 6h13q11-11 0-24Z" />
        </g>
        <path d="M67 82c11-12 33-15 55-12 19 3 28 11 27 23-1 14-19 18-40 16l-31-3Z" fill="#dc9255" />
        <path d="M75 92c15 7 32 9 46 7l7 8c-15 5-34 2-50-1Z" fill="#ffe4ba" stroke="none" />
        <path className="konami-dog-paw" d="M72 91q-4 13 0 22c-7-1-13 2-12 7h16q8-2 7-19" fill="#ffe4ba" />
        <path className="konami-dog-paw konami-dog-paw-alt" d="M130 88q-14 3-12 15l4 9c-9 0-12 4-10 8h15q7-3 5-12l-2-6" fill="#dc9255" />
        <path d="M71 72q3 10 14 23l-8 8q-13-8-17-22Z" fill="#ad4967" />
        <circle cx="76" cy="102" r="6" fill="#ffd675" />
        <path d="M74 101h4" stroke="#ad642d" strokeWidth="1.5" />
        <path d="M25 67c1-17 13-30 31-31 16-2 28 7 32 20 4 15-5 29-20 33-16 5-45 0-48-13-1-4 1-7 5-9Z" fill="#dc9255" />
        <path d="M42 68c-6-3-13-4-19-2-9 3-10 11-3 17 10 9 28 8 37 2 5-4 2-11-4-13Z" fill="#ffe4ba" />
        <path d="M71 46c10-2 17 4 21 15 3 10 1 23-7 26-9 3-17-7-20-18-3-10-2-19 6-23Z" fill="#a35a3d" />
        <path d="M73 53c7 0 12 11 13 20" fill="none" stroke="#cb845d" />
        <ellipse cx="45" cy="63" rx="3.6" ry="4.8" fill="#38231f" stroke="none" />
        <circle cx="44" cy="61.5" r="1.2" fill="#fff5df" stroke="none" />
        <ellipse cx="19" cy="70" rx="5" ry="4" fill="#38231f" stroke="none" />
        <path d="M21 75q6 8 14 3" fill="none" />
        <ellipse cx="53" cy="74" rx="5" ry="3" fill="#ed8595" stroke="none" />
        {dogHats[costumeIndex % dogHats.length]}
      </g>
    </svg>
  )
}

export default KonamiDogArt
