import React from 'react';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';

export function Mark() {
  return (
    <Svg width={28} height={28} viewBox="0 0 32 32">
      <Path
        fill="#07594e"
        d="M2 2h5a8 8 0 0 1 8 8v5h-5a8 8 0 0 1-8-8zM2 30v-5a8 8 0 0 1 8-8h5v5a8 8 0 0 1-8 8zM30 30h-5a8 8 0 0 1-8-8v-5h5a8 8 0 0 1 8 8z"
      />
      <Circle cx={23.5} cy={8.5} r={6.5} fill="#eca641" />
    </Svg>
  );
}

export function ReceiptArt() {
  return (
    <Svg width="100%" height={164} viewBox="0 0 320 172">
      <Defs>
        <LinearGradient id="paper" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0" stopColor="white" />
          <Stop offset="1" stopColor="#f5fbf7" />
        </LinearGradient>
        <LinearGradient id="shield" x1="10%" y1="0%" x2="90%" y2="100%">
          <Stop offset="0" stopColor="#258576" />
          <Stop offset="1" stopColor="#004538" />
        </LinearGradient>
      </Defs>
      <Ellipse cx="160" cy="151" rx="88" ry="7" fill="#b3d9c8" opacity=".55" />
      <Path
        d="M30 98Q56 82 74 106T92 98Q74 82 80 120T148 137M206 59Q267 82 278 37"
        stroke="#91beaf"
        strokeDasharray="4 5"
        strokeWidth="1.5"
        fill="none"
      />
      <G rotation={10} origin="165,84">
        <Rect x={124} y={30} width={99} height={108} rx={8} fill="#90c5b0" />
        <Path d="M134 38H212M134 47H212" stroke="#c8e7d8" strokeWidth={4} />
      </G>
      <G rotation={-9} origin="147,90">
        <Path
          d="M96 31q0-9 9-9h85q9 0 9 9v111l-9-5-9 6-8-6-8 6-9-6-9 6-9-6-8 6-8-6-9 6-9-6-8 5z"
          fill="#418778"
          opacity=".17"
          transform="translate(0 4)"
        />
        <Path
          d="M96 31q0-9 9-9h85q9 0 9 9v111l-9-5-9 6-8-6-8 6-9-6-9 6-9-6-8 6-8-6-9 6-9-6-8 5z"
          fill="url(#paper)"
          stroke="#b8d6ca"
        />
        <Rect x="110" y="36" width="40" height="7" rx="3" fill="#1b6c5e" />
        <Path
          d="M110 55H185M110 97H185"
          stroke="#b1cec4"
          strokeDasharray="3 3"
          strokeWidth="1.3"
        />
        <Path
          d="M112 66H148M112 77H141M112 88H151M171 66H183M171 77H183M171 88H183"
          stroke="#a2beb6"
          strokeWidth="4.7"
          strokeLinecap="round"
        />
        {[
          0, 3, 7, 10, 15, 17, 22, 26, 31, 33, 37, 42, 45, 50, 54, 58, 62, 66,
          69,
        ].map((x, i) => (
          <Rect
            key={x}
            x={111 + x}
            y={107}
            width={i % 3 === 1 ? 3 : 1.4}
            height={17}
            fill="#3f6d64"
          />
        ))}
      </G>
      <G rotation={9} origin="202,117">
        <Path
          d="M201 78q13 11 34 13v22q0 24-34 39-34-15-34-39V91q21-2 34-13Z"
          fill="url(#shield)"
          stroke="#E3F4E9"
          strokeWidth="3"
        />
        <Path
          d="M201 87q12 9 26 10v16q0 19-26 31-26-12-26-31V97q14-1 26-10Z"
          stroke="#8bc9b6"
          fill="none"
        />
        <Path
          d="m187 114 10 10 18-21"
          stroke="white"
          strokeWidth="5.7"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </G>
      <Path
        d="M69 34q1 13 13 14-12 1-13 14-2-13-14-14 12-1 14-14M248 63q1 9 10 10-9 1-10 10-1-9-10-10 9-1 10-10"
        fill="#E9A238"
      />
      <Circle cx={258} cy={111} r={3.5} fill="#76b49c" />
      <Circle cx={84} cy={25} r={2.6} fill="#76b49c" />
    </Svg>
  );
}
