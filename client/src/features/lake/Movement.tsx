import { useEffect, useId, useState } from "react";

type Point = [number, number, number];
export function Movement({ motion }: { motion: string }) {
  const name = useId().replace(/:/g, "");
  const [angle, rotate] = useState(38),
    [slow, speed] = useState(false);
  const [play, toggle] = useState(
    () => !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );
  const [phase, frame] = useState(0);
  useEffect(() => {
    if (!play) return;
    const timer = setInterval(() => frame((v) => (v + (slow ? 0.025 : 0.05)) % (Math.PI * 2)), 40);
    return () => clearInterval(timer);
  }, [slow, play]);
  const t = (1 - Math.cos(phase)) / 2,
    r = (angle * Math.PI) / 180;
  const seated = ["row", "press"].includes(motion),
    squat = motion === "mini";
  const hip: Point = [
    0,
    seated ? 121 : 105 + (squat ? 16 * t : 0),
    seated ? -12 : squat ? -18 * t : 0,
  ];
  const upper: Point = [0, hip[1] - 54, hip[2] + (squat ? 14 * t : 0)];
  const xy = ([x, y, z]: Point) => [
    118 + x * Math.cos(r) + z * Math.sin(r),
    y + (z * Math.cos(r) - x * Math.sin(r)) * 0.085 + 8,
  ];
  const fill = "url(#" + name + ")";
  function bone(a: Point, b: Point, width: number, end = width * 0.75) {
    const [x, y] = xy(a),
      [u, v] = xy(b),
      length = Math.hypot(u - x, v - y);
    return (
      <g
        transform={
          "translate(" +
          x +
          "," +
          y +
          ") rotate(" +
          (Math.atan2(v - y, u - x) * 180) / Math.PI +
          ")"
        }
      >
        <path
          d={
            "M0 " +
            width +
            " Q" +
            -width * 1.5 +
            " 0 0 " +
            -width +
            " Q" +
            length * 0.42 +
            " " +
            -width * 1.08 +
            " " +
            length +
            " " +
            -end +
            " Q" +
            (length + end * 1.5) +
            " 0 " +
            length +
            " " +
            end +
            " Q" +
            length * 0.45 +
            " " +
            width +
            " 0 " +
            width
          }
          fill={fill}
          stroke="#bcfff3"
          strokeWidth=".7"
        />
      </g>
    );
  }
  function side(sign: number) {
    const shoulder: Point = [sign * 20, upper[1], upper[2]],
      pelvis: Point = [sign * 10, hip[1], hip[2]];
    const knee: Point = [
      sign * 12,
      seated ? 121 : 146 + (squat ? 3 * t : 0),
      seated ? 29 : squat ? 10 * t : 2,
    ];
    const foot: Point = [sign * 12, seated ? 162 : 187, seated ? 29 : 0];
    const curling = motion === "curl",
      a = 2.35 * t;
    const f = motion === "row" ? 1 - t : t;
    const elbow: Point = [
      sign * (seated ? 28 : 22),
      upper[1] + (seated ? 19 - 12 * f : 29),
      upper[2] + (seated ? -6 + 32 * f : squat ? 13 : 1),
    ];
    const hand: Point = [
      sign * 21,
      elbow[1] + (seated ? -10 : curling ? 25 * Math.cos(a) : 10),
      elbow[2] + (seated ? 22 : curling ? 25 * Math.sin(a) + 4 : 21),
    ];
    const [hx, hy] = xy(hand);
    return (
      <g>
        {bone(pelvis, knee, 10, 7)}
        {bone(knee, foot, 7.5, 4)}
        {bone(foot, [foot[0], foot[1] + 3, foot[2] + 14], 5, 4)}
        {bone(shoulder, elbow, 7, 5)}
        {bone(elbow, hand, 5.8, 3.5)}
        <circle cx={hx} cy={hy} r="4.6" fill="#bbfaed" />
        {curling && (
          <g stroke="#ffe4a7" strokeWidth="4">
            <path d={"M" + (hx - 9) + " " + hy + "h18"} />
            <path strokeWidth="6" d={"M" + (hx - 8) + " " + (hy - 6) + "v12m16 -12v12"} />
          </g>
        )}
        {seated && (
          <path
            d={"M" + hx + " " + (hy - 8) + "v16"}
            stroke="#ffdfa0"
            strokeWidth="5"
            strokeLinecap="round"
          />
        )}
      </g>
    );
  }
  const [cx, cy] = xy(upper);
  return (
    <div className="dw-stack">
      <svg
        role="img"
        aria-label="Illustrated movement guide"
        className="h-56 w-full"
        viewBox="0 0 240 222"
      >
        <defs>
          <linearGradient id={name} x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="#d8fff7" stopOpacity=".95" />
            <stop offset=".3" stopColor="#4fedcf" stopOpacity=".44" />
            <stop offset=".75" stopColor="#087f82" stopOpacity=".32" />
            <stop offset="1" stopColor="#bcfff5" stopOpacity=".8" />
          </linearGradient>
        </defs>
        <ellipse
          cx="120"
          cy={seated ? 179 : 201}
          rx="74"
          ry="10"
          stroke="#92eac15e"
          fill="#70fff409"
        />
        {seated && (
          <g stroke="#9ac7c5" opacity=".7" strokeLinecap="round" strokeWidth="6">
            <path d={"M" + (xy(hip)[0] - 17) + " 139h46m-23 0v36"} />
          </g>
        )}
        {side(1)}
        {bone(hip, upper, 13, 21)}
        {bone(upper, [0, upper[1] - 17, upper[2]], 6)}
        <ellipse
          cx={cx + 4 * Math.sin(r)}
          cy={cy - 23}
          rx="11"
          ry="14"
          fill={fill}
          stroke="#c0ffed"
        />
        {side(-1)}
      </svg>
      <div className="dw-actions">
        <button onClick={() => toggle(!play)}>{play ? "Pause demo" : "Play demo"}</button>
        <button aria-pressed={slow} onClick={() => speed(!slow)}>
          ½ speed
        </button>
      </div>
      <label>
        View angle{" "}
        <input
          className="align-middle w-1/2"
          type="range"
          min="0"
          max="135"
          value={angle}
          onChange={(e) => rotate(+e.target.value)}
        />
      </label>
    </div>
  );
}
