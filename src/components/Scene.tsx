/** Das Plakat auf der Startseite: Berge, ein Viadukt und ein Zug, der einmal hereinfährt. Selbst gezeichnet, flach wie alte Reiseplakate. Nachts leuchten die Fenster. */
const ARCH = 38
export function Scene() {
  const arches = Array.from({ length: 13 }, (_, i) => `M${i * ARCH - 2} 300V250a15 15 0 0 1 30 0V300Z`).join('')
  const cars = [0, 58, 116]
  return (
    <svg className="scene" viewBox="0 0 430 330" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <circle className="sc-sun" cx="322" cy="118" r="31" />
      <path className="sc-far" d="M0 204 38 180 70 194 112 164 150 190 186 168 224 192 262 158 284 172 334 124 372 160 392 146 430 172V330H0Z" />
      <path className="sc-snow" d="M334 124 316.300 141 325 139.500 332 148 341 140 350.600 139.700ZM262 158 250 168.700 258 167.500 263 172 272 164.400ZM112 164 102 171.100 110 170 114 174 121.500 170.500ZM392 146 384 151.600 391 151 395 155.500 400 151.500Z" />
      <path className="sc-hill" d="M0 226C58 196 112 214 176 212S318 184 430 214V330H0Z" />
      <path className="sc-stone" fillRule="evenodd" d={`M-10 222H440V300H-10Z${arches}`} />
      <path className="sc-deck" d="M-10 217.500H440V225H-10Z" />
      <g className="sc-train">
        {cars.map((x) => (
          <g key={x} transform={`translate(${x} 0)`}>
            <path className="sc-car" d="M1 200.500h54v15H1z" />
            <path className="sc-stripe" d="M1 211.500h54v2H1z" />
            <path className="sc-win" d="M5 203.500h7v5H5zM15 203.500h7v5h-7zM25 203.500h7v5h-7zM35 203.500h7v5h-7zM45 203.500h6v5h-6z" />
          </g>
        ))}
        <path className="sc-car" d="M175 200.500h26c11 0 19 6 23 12.500.8 1.400 0 2.500-1.500 2.500H175z" />
        <path className="sc-stripe" d="M175 211.500h47.200l1.200 2H175z" />
        <path className="sc-win" d="M179 203.500h7v5h-7zM189 203.500h7v5h-7zM202 203.500c5.500.300 10 2.400 13.500 5.500H202z" />
      </g>
      <path className="sc-front" d="M0 282C66 262 128 290 214 284S360 256 430 276V330H0Z" />
    </svg>
  )
}
