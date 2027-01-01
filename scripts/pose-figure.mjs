export function installPoseFixture() {
  window.renderTestPose = (c, move, mirror, k, i, options) => {
    // Original articulated synthetic training figure. The labels are set from
    // the joint rotations, before the detector has seen a single pixel.
    const g = c.getContext("2d");
    const ellipse = (x, y, w, h, ink) => {
      g.beginPath();
      g.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
      g.fillStyle = ink;
      g.fill();
    };
    const limb = (a, b, w, color) => {
      g.lineCap = "round";
      g.lineWidth = w;
      g.strokeStyle = color;
      g.beginPath();
      g.moveTo(...a);
      g.lineTo(...b);
      g.stroke();
    };
    const skin = "#c6805e",
      hair = "#26232a";
    const curl = move === "curl";
    g.save();
    g.fillStyle = "#e7e5df";
    g.fillRect(0, 0, 480, 600);
    g.fillStyle = "#c5c7c7";
    g.fillRect(0, 512, 480, 88);
    const figure = () => {
      if (mirror) {
        g.translate(480, 0);
        g.scale(-1, 1);
      }
      const q = curl ? 0 : Math.max(0, k);
      const x = 240 - q * 51,
        y = 303 + q * 27;
      const sx = x + q * (42 + (options.lean || 0)),
        sy = y - 148 + q * 9;
      ellipse(248, 558, 123, 9, "#afb0b0");
      for (let side of [-1, 1]) {
        const foot = [240 + side * (54 + (options.stance || 0)), 536],
          knee = [240 + side * 45 + q * 32, 423 + q * 5],
          hip = [x + side * 24, y];
        limb(hip, knee, 47, "#23304b");
        limb(knee, foot, 33, "#243754");
        limb([foot[0], 544], [foot[0] + side * 10 + 11, 550], 22, hair);
        limb([foot[0] - 5, 555], [foot[0] + side * 10 + 18, 558], 6, "#fafafa");
      }
      limb([sx, sy], [x, y], 92, "#157b8d");
      limb([sx, sy - 42], [sx, sy], 34, skin);
      ellipse(sx, sy - 62, 36, 44, skin);
      ellipse(sx, sy - 86, 36, 22, hair);
      for (let j of [-1, 1]) ellipse(sx + j * 13, sy - 60, 3, 3, hair);
      limb([sx - 7, sy - 43], [sx + 7, sy - 43], 3, "#813c31");
      for (let side of [-1, 1]) {
        const a = [sx + side * 51, sy],
          b = [sx + side * 74, sy + 96];
        const rad = curl ? 0.18 + 2.12 * Math.max(0, k) : 0.49;
        const wrist = [
          b[0] + side * (87 + (options.arm || 0)) * Math.sin(rad),
          b[1] + 87 * Math.cos(rad),
        ];
        limb(a, b, 31, skin);
        limb(a, [sx + side * 61, sy + 43], 42, "#147586");
        limb(b, wrist, 25, skin);
        ellipse(...wrist, 15, 18, skin);
      }
    };
    if (options.pair) {
      for (const pos of [0, 240]) {
        g.save();
        g.translate(pos - 10, 120);
        g.scale(0.54, 0.63);
        figure();
        g.restore();
      }
    } else {
      g.translate((options.x || 0) + (options.jitter ? Math.sin(i) * 10 : 0), options.y || 0);
      g.scale(options.scale || 1, options.scale || 1);
      figure();
    }
    if (options.cover && i >= 9 && i <= 12) {
      g.resetTransform();
      g.fillStyle = "#999";
      g.fillRect(0, 315, 480, 285);
    }
    if (k < 0) {
      g.resetTransform();
      g.fillStyle = "#e7e5df";
      g.fillRect(0, 0, 480, 600);
    }
    g.restore();
  };
}
