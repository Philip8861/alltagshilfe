import { KartenAnimation } from "./KartenAnimation";
import grenzen from "./grenzen.json";
import punkte from "./kartenpunkte.json";

// Alle Konturen und Pinspitzen teilen dieselbe Projektion. Nur die orangefarbenen
// Übersichtspunkte sind für eine ausgewogene Darstellung ausgedünnt und gesetzt.
const project = ([lon, lat]: number[]) => [(lon - 6.64) * 100, (50.55 - lat) * 145];
const pair = (p: number[]) => p.map(n => +n.toFixed(3)).join(",");
const midpoint = (a: number[], b: number[]) => pair(a.map((x, i) => (x + b[i]) / 2));
function contour(ring: number[][], open: boolean) {
  const pts = (open ? ring : ring.slice(0, -1)).map(project);
  const last = pts[pts.length - 1];
  let d = "M" + (open ? pair(pts[0]) : midpoint(last, pts[0]));
  for (let i = open ? 1 : 0; i < pts.length - (open ? 1 : 0); i++) {
    d += "Q" + pair(pts[i]) + " " + midpoint(pts[i], pts[(i + 1) % pts.length]);
  }
  return d + (open ? "L" + pair(last) : "Z");
}
const paths = (grenzen as [string,number[][][]][]).map(([code, rings]) => {
  const open = code === "07" || code === "14";
  return {code, open, d: rings.map(r => contour(r, open)).join("")};
});
const ink = "#0c5068";

export function Einsatzkarte() {
  return (
    <KartenAnimation>
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 784 514" role="img" focusable="false"
        aria-label="Alltagshilfe-Süd in Baden-Württemberg und Bayern. Unsere Regionen um Freiburg, Konstanz, Wangen, Ulm, Augsburg und Bad Grönenbach reichen bis Sonthofen und Oberstdorf."
        style={{width:"100%",height:"auto",display:"block",background:"#fafbfc",pointerEvents:"none"}}>
        <metadata>© GeoBasis-DE / BKG 2026 (Daten verändert) · dl-de/by-2-0 · © OpenStreetMap-Mitwirkende, ODbL · WZB, Markus Konrad 2019 · Destatis GV-ISys 2026. Orangefarbene Punkte zur regionalen Orientierung.</metadata>
        <style>{`
          .ahs-small{display:none}
          @keyframes ahs-einblenden{
            from{opacity:0;transform:scale(0)}
            to{opacity:1;transform:scale(1)}
          }
          .ahs-dot{paint-order:stroke fill;transform-box:fill-box;transform-origin:center}
          @media (prefers-reduced-motion:no-preference){
            [data-ahs-dots="visible"] .ahs-dot{animation:ahs-einblenden 900ms ease-out both}
            @media (scripting:enabled){[data-ahs-dots="waiting"] .ahs-dot{opacity:0}}
          }
          @media print{.ahs-dot{animation:none!important;opacity:1!important;transform:none!important}}
          .ahs-pin-symbol{shape-rendering:geometricPrecision}
          .ahs-lands{filter:drop-shadow(0 1px 3px #0c506825) drop-shadow(0 10px 24px #0c50682b)}
          .ahs-towns{font-family:"Nunito Sans",Arial,sans-serif;font-weight:750;letter-spacing:-.26px;paint-order:stroke;stroke-linejoin:round}
          @container (max-width:559px){
            .ahs-small{display:inline}
            .ahs-wide{display:none}
            .ahs-scale{transform:scale(1.21);transform-origin:0 0}
          }
        `}</style>
        <defs><radialGradient id="ahs-paper"><stop stopColor="#fafbfc"/><stop offset="1" stopColor="#e6f0f2"/></radialGradient></defs>
        <g className="ahs-lands" stroke={ink} strokeWidth="4.75" strokeLinecap="round" strokeLinejoin="round">
          {paths.map(p=><path key={p.code} d={p.d} fill={p.open?"none":"url(#ahs-paper)"} fillRule="evenodd"/>)}
        </g>
        {(["wide","small"] as const).map(size=>(
          <g key={size} className={"ahs-"+size} fill="#F78F2E" stroke="#fff" strokeOpacity="0.96" strokeWidth={size==="wide"?3.6:3.8}>
            {punkte[size].map(([plz,x,y],i)=>(
              <circle key={plz} className="ahs-dot" data-plz={plz} cx={x} cy={y}
                r={size==="wide"?3.75:4.65}
                style={{animationDelay:Math.round(20*i/(punkte[size].length-1))*90+"ms"}}/>
            ))}
          </g>
        ))}
        {punkte.pins.map(pin=>(
          <g key={pin.id} data-ort={pin.name} transform={"translate("+pair(project(pin.xy))+")"}>
            <g className="ahs-scale">
              <g className="ahs-pin-symbol" fill={ink}>
                <path stroke="#fafbfc" strokeWidth="3" paintOrder="stroke" d="M0 0C-2 0 -15.5 -13.8 -15.5 -24A15.5 15.5 0 0 1 15.5 -24C15.5 -13.8 2 0 0 0Z"/>
                <path fill="#ff9935" d="M0 -4.1C-3.1 -7.3 -12.4 -17.3 -12.4 -24A12.4 12.4 0 0 1 12.4 -24C12.4 -17.3 3.1 -7.3 0 -4.1Z"/>
                <circle cy="-24" r="6.65"/>
                <circle cy="-24" r="3.85" fill="#fafbfc"/>
              </g>
              {(["wide","small"] as const).map(size=>(
                <text key={size} className={"ahs-towns ahs-"+size} x={pin[size][0]} y={pin[size][1]} fill={ink} stroke="#fff" strokeWidth="5" textAnchor={pin.id==="allgaeu"?"start":"middle"} fontSize={size==="wide"?15:18}>
                  {pin.name}{pin.id==="allgaeu"&&size==="wide"&&<tspan x={pin[size][0]+56} textAnchor="middle" dy="15" fontSize="12" fontWeight="600">(Allgäu)</tspan>}
                </text>
              ))}
            </g>
          </g>
        ))}
      </svg>
    </KartenAnimation>
  );
}
