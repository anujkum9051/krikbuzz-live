import React from "react";

// A decorative night ground. Seating and pitch geometry are independent of match data.
function Tower({ x, y, scale, angle }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale}) rotate(${angle})`}>
      <path
        d="M-8 180 -4 9H4L8 180"
        fill="#183540"
        stroke="#7095a1"
        strokeWidth="1.6"
      />
      {Array.from({ length: 12 }, (_, i) => (
        <path
          key={i}
          transform={`translate(0 ${i * 12 + 14})`}
          d="M-5 0 5 6 -5 12"
          stroke="#7aabb9"
          strokeWidth="1.3"
          fill="none"
        />
      ))}
      <path
        d="M-23 10 0 33 23 10"
        stroke="#527d8e"
        strokeWidth="4"
        fill="none"
      />
      <rect x="-38" y="-13" width="76" height="29" rx="2" fill="#91aaae" />
      <rect x="-36" y="-11" width="72" height="24" fill="url(#bulbs)" />
      <ellipse rx="116" ry="82" fill="url(#glare)" />
      <ellipse rx="73" ry="31" fill="url(#glare)" />
    </g>
  );
}
export default function Stadium() {
  const rim = "M-30 90Q255 241 640 103";
  return (
    <svg
      aria-hidden="true"
      className="ground"
      viewBox="0 0 600 300"
      preserveAspectRatio="xMaxYMax slice"
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#0c1c2c" />
          <stop offset=".38" stopColor="#21465d" />
          <stop offset=".61" stopColor="#47858a" />
          <stop offset="1" stopColor="#132431" />
        </linearGradient>
        <radialGradient id="glare">
          <stop stopColor="white" stopOpacity=".95" />
          <stop offset=".3" stopColor="#cbf6ff" stopOpacity=".56" />
          <stop offset=".62" stopColor="#8cdfff" stopOpacity=".13" />
          <stop offset="1" stopColor="#75cdff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="grass">
          <stop stopColor="#399669" />
          <stop offset="1" stopColor="#0c503f" />
        </radialGradient>
        <linearGradient id="beam" x2="0" y2="1">
          <stop stopColor="#c9ffff" stopOpacity=".3" />
          <stop offset="1" stopColor="#9ddbf6" stopOpacity="0" />
        </linearGradient>
        <pattern id="bulbs" width="6" height="6" patternUnits="userSpaceOnUse">
          <rect width="6" height="6" fill="#93c4d8" />
          <circle cx="3" cy="3" r="2.5" fill="white" />
        </pattern>
        <pattern
          id="crowd"
          width="47"
          height="13"
          patternUnits="userSpaceOnUse"
        >
          {Array.from({ length: 64 }, (_, i) => (
            <circle
              key={i}
              cx={(i * 13.17) % 47}
              cy={(i * i * 7.34) % 13}
              r={i % 4 === 0 ? 1.1 : 0.74}
              fill={
                [
                  "#bbd5dd",
                  "#476576",
                  "#7992a1",
                  "#45596c",
                  "#f4cd98",
                  "#234655",
                  "#48afac",
                ][i % 7]
              }
            />
          ))}
        </pattern>
        <clipPath id="oval">
          <ellipse cx="309" cy="301" rx="407" ry="68" />
        </clipPath>
      </defs>
      <path fill="url(#sky)" d="M0 0h600v300H0z" />
      {Array.from({ length: 60 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 317.31) % 600}
          cy={(i * i * 1.97) % 142}
          r={i % 5 === 0 ? 0.9 : 0.5}
          fill="#b9d7ee"
          opacity=".47"
        />
      ))}
      <path
        d="M0 73 138 88 164 85 288 106 326 106 282 114 137 96 0 93ZM600 54 549 65 462 92 533 68 570 52ZM600 99 477 112 423 129 600 104Z"
        fill="#94b0c0"
        opacity=".13"
      />
      <g opacity=".6">
        {Array.from({ length: 70 }, (_, i) => (
          <rect
            key={i}
            x={i * 9}
            y={157 - ((i * 17) % 31)}
            width={(i % 4) + 7}
            height="60"
            fill="#102939"
          />
        ))}
      </g>
      <Tower x={258} y={109} scale={0.44} angle={-8} />
      <Tower x={384} y={86} scale={0.59} angle={-10} />
      <Tower x={526} y={47} scale={0.85} angle={-14} />
      <path
        d="M491 50 286 213H512L554 39ZM368 91 177 216H394L401 81Z"
        fill="url(#beam)"
      />
      <path d={rim + "V300H-30Z"} fill="#0b2030" />
      {Array.from({ length: 15 }, (_, i) => (
        <g
          key={i}
          transform={`translate(${i * 43} ${106 + i * 14.9 - i * i * 1.04})`}
        >
          <path d="M0 0v-15" stroke="#7399a1" strokeWidth="1" />
          <path d="M0-15l12 2-12 3z" fill={i % 2 ? "#49ceb1" : "#a2d3f8"} />
        </g>
      ))}
      {[0, 1].map((t) => (
        <g key={t} transform={`translate(0 ${t * 33})`}>
          <path d={rim} fill="none" stroke="#77a6ae" strokeWidth="4" />
          <path
            d={rim}
            fill="none"
            stroke="#daffff"
            strokeWidth="2"
            strokeDasharray="7 2"
          />
          <path
            d={rim}
            transform="translate(0 9)"
            fill="none"
            stroke="#365465"
            strokeWidth="7"
            strokeDasharray="15 4"
          />
          <path
            d={rim}
            transform="translate(0 9)"
            fill="none"
            stroke="#ffdfae"
            strokeWidth="3"
            strokeDasharray="3 6 6 16"
          />
          <path
            d={rim}
            transform="translate(0 22)"
            fill="none"
            stroke="url(#crowd)"
            strokeWidth="16"
          />
        </g>
      ))}
      <path
        d={rim}
        transform="translate(0 66)"
        fill="none"
        stroke="#4db5a7"
        strokeWidth="4"
        strokeDasharray="32 2 24 2"
      />
      <ellipse
        cx="309"
        cy="301"
        rx="407"
        ry="69"
        fill="url(#grass)"
        stroke="#84c4ba"
        strokeWidth="2"
      />
      <g clipPath="url(#oval)">
        {Array.from({ length: 14 }, (_, i) => (
          <path
            key={i}
            d={`M${i * 48} 232l45 75h-34l-36-75Z`}
            fill="#80c183"
            opacity=".12"
          />
        ))}
      </g>
      <ellipse
        cx="309"
        cy="300"
        rx="371"
        ry="59"
        fill="none"
        stroke="#c5eaac"
        strokeWidth="1.3"
        opacity=".77"
      />
      <path d="M380 287l-66-22h33l69 22Z" fill="#b9b078" opacity=".6" />
    </svg>
  );
}
