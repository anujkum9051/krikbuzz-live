import React from "react";
export default function Crest({ away = false }) {
  return (
    <svg className="crest" viewBox="0 0 54 60" aria-hidden="true">
      <path
        d="M27 2 50 10V29Q49 46 27 57 5 46 4 29V10Z"
        fill={away ? "#5c211a" : "#0e3870"}
        stroke={away ? "#ff975e" : "#69bdff"}
        strokeWidth="2.5"
      />
      <path
        d="M27 6 46 13V29Q45 43 27 52 9 43 8 29V13Z"
        fill={away ? "#bd4929" : "#1365bd"}
      />
      {away ? (
        <g>
          <path
            fill="#ffbd77"
            d="M2 13 28 20 37 27 14 23 19 29 33 32 18 33 33 42 43 27 50 24 35 18 25 18Z"
          />
          <path
            fill="#fff6e7"
            d="M5 16 25 22 35 22 48 26 40 28 32 38 24 34 32 33 37 27 21 27Z"
          />
          <path fill="#6c2011" d="M30 23 39 25 34 26Z" />
        </g>
      ) : (
        <g>
          <path
            fill="#62dbff"
            d="M5 33Q13 33 19 21T42 14Q33 13 32 18 43 15 45 27 39 22 34 26 43 23 45 32 38 29 30 36 21 44 5 33"
          />
          <path
            fill="#f2ffff"
            d="M5 33Q16 35 21 24T39 14Q27 17 28 25 28 31 35 28 32 37 21 37Z"
          />
          <path fill="#94eeff" d="M16 40Q25 43 32 37L43 32 29 45Z" />
        </g>
      )}
    </svg>
  );
}
