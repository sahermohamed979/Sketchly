import rough from "roughjs";

const BASE_INK = "#202941";
export const INKS = ["var(--landing-ink)", "#375cf6", "#ee5146", "#108364"] as const;

type Pair = [number, number];

export function drawTrail(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  dark = false,
): void {
  const ratio = Math.min(window.devicePixelRatio, 2);
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Keep the peaks centred, with a closer crop on phones.
  const scale = Math.max(0.001, Math.min(width / (width < 700 ? 875 : 1230), height / 555));
  ctx.scale(scale * ratio, scale * ratio);
  ctx.translate((width / scale - 1200) / 2, (height / scale - 550) / 2);
  const rc = rough.canvas(canvas);
  const palette = dark
    ? {
        ink: "#94a3b8",
        mountains: ["#1e2942", "#1c263f", "#243252"] as const,
        shadowFill: "#141c30",
        shadowHatch: "#32487a",
        snow: "#cbd8f0",
        groundFill: "#151b2d",
        pineFill: "#2d7a5e",
        grass: "#34a87e",
      }
    : {
        ink: BASE_INK,
        mountains: ["#deecff", "#daeaff", "#c3dcff"] as const,
        shadowFill: "#94baff",
        shadowHatch: "#608eee",
        snow: "white",
        groundFill: "white",
        pineFill: "#84dfb3",
        grass: "#208463",
      };
  const { ink } = palette;
  let seed = 20;
  const pen = { stroke: ink, strokeWidth: 2.6, roughness: 1.3 };
  function line(points: Pair[], stroke: string = ink): void {
    rc.linearPath(points, { ...pen, stroke, seed: ++seed });
  }
  function shape(points: Pair[], fill: string): void {
    rc.polygon(points, { ...pen, fill, fillStyle: "solid", seed: ++seed });
  }
  function shade(points: Pair[], fill: string): void {
    rc.polygon(points, {
      stroke: "none",
      fill,
      hachureGap: 7,
      fillWeight: 2.6,
      seed: ++seed,
    });
  }

  // Layered triangular ridges with hatched shadow faces.
  function mountain(
    x: number,
    y: number,
    w: number,
    h: number,
    fill: string,
  ): void {
    const apex: Pair = [x, y];
    const right: Pair = [x + w, y + h];
    shape([[x - w, y + h], apex, right], fill);
    const shadow: Pair[] = [
      apex,
      [x + w * 0.14, y + h * 0.47],
      [x + w * 0.04, y + h * 0.55],
      [x + w * 0.28, y + h],
      right,
    ];
    shape(shadow, palette.shadowFill);
    shade(shadow, palette.shadowHatch);
    shape(
      [
        apex,
        [x + w * 0.36, y + h * 0.36],
        [x + w * 0.18, y + h * 0.31],
        [x + w * 0.08, y + h * 0.42],
        [x - w * 0.06, y + h * 0.28],
        [x - w * 0.19, y + h * 0.39],
        [x - w * 0.21, y + h * 0.3],
        [x - w * 0.38, y + h * 0.38],
      ],
      palette.snow,
    );
  }
  mountain(457, 197, 206, 222, palette.mountains[0]);
  mountain(809, 181, 208, 235, palette.mountains[1]);
  mountain(651, 107, 260, 315, palette.mountains[2]);
  line([
    [651, 108],
    [650, 33],
  ]);
  rc.path(
    "M78 433 Q245 366 411 400 Q539 431 692 396 Q930 351 1133 430 Q1180 465 1060 478 Q870 493 703 505 Q465 529 243 494 Q24 473 78 433Z",
    { fill: palette.groundFill, fillStyle: "solid", stroke: "none", seed: 53 },
  );
  rc.path("M78 433 Q245 366 411 400 Q539 431 692 396 Q930 351 1133 430", {
    ...pen,
    seed: 20,
  });
  const pine = (x: number, y: number, h: number): void => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(h / 100, h / 100);
    line([
      [0, 0],
      [0, -30],
    ]);
    shape(
      [
        [0, -100],
        [-22, -60],
        [-12, -60],
        [-29, -34],
        [-17, -35],
        [-36, -11],
        [33, -11],
        [17, -35],
        [28, -34],
        [12, -60],
        [21, -59],
      ],
      palette.pineFill,
    );
    line([
      [0, -68],
      [0, -8],
    ]);
    ctx.restore();
  };
  for (const [x, y, h] of [
    [171, 410, 124],
    [108, 425, 84],
    [238, 415, 78],
    [407, 408, 98],
    [477, 426, 64],
    [850, 392, 91],
    [931, 421, 131],
    [1005, 428, 97],
    [1071, 445, 55],
  ])
    pine(x, y, h);
  for (const x of [140, 458, 521, 810, 879, 1055]) {
    const y = 456 + (x % 53);
    line(
      [
        [x - 9, y - 10],
        [x, y],
        [x + 6, y - 14],
      ],
      palette.grass,
    );
  }
}

export function drawPiece(canvas: HTMLCanvasElement, kind: "sun" | "tent", dark = false): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  canvas.width = kind === "sun" ? 400 : 520;
  canvas.height = kind === "sun" ? 400 : 360;
  ctx.scale(2, 2);
  const rc = rough.canvas(canvas);
  const ink = BASE_INK;
  const pen = { stroke: ink, strokeWidth: 2.6, roughness: 1.3 };
  let seed = 140;
  function line(points: Pair[], stroke: string = ink): void {
    rc.linearPath(points, { ...pen, stroke, seed: ++seed });
  }
  function shape(points: Pair[], fill: string): void {
    rc.polygon(points, { ...pen, fill, fillStyle: "solid", seed: ++seed });
  }
  if (kind === "sun") {
    if (dark) {
      ctx.save();
      ctx.translate(100, 100);
      ctx.rotate(-0.28);
      ctx.translate(-100, -100);
      rc.path("M 131 56 A 54 54 0 1 0 131 144 A 46 46 0 0 1 131 56 Z", {
        ...pen,
        stroke: "#d9c27e",
        fill: "#fef3c7",
        fillStyle: "solid",
        seed: 41,
      });
      rc.circle(72, 92, 14, {
        ...pen,
        strokeWidth: 1.8,
        stroke: "#d4b76a",
        fill: "#f5df9c",
        fillStyle: "solid",
        seed: 42,
      });
      rc.circle(84, 122, 9, {
        ...pen,
        strokeWidth: 1.6,
        stroke: "#d4b76a",
        fill: "#f5df9c",
        fillStyle: "solid",
        seed: 43,
      });
      ctx.restore();
      for (const [sx, sy, sr] of [
        [144, 72, 7],
        [158, 104, 5],
        [136, 130, 4],
      ] as const) {
        rc.linearPath(
          [
            [sx - sr, sy],
            [sx + sr, sy],
          ],
          { ...pen, strokeWidth: 2, stroke: "#bae6fd", seed: ++seed },
        );
        rc.linearPath(
          [
            [sx, sy - sr],
            [sx, sy + sr],
          ],
          { ...pen, strokeWidth: 2, stroke: "#bae6fd", seed: ++seed },
        );
      }
      return;
    }
    ctx.translate(0, -41);
    const sunX = 100;
    rc.circle(sunX, 141, 108, {
      ...pen,
      stroke: "#e29a12",
      fill: "#ffdc64",
      fillStyle: "solid",
      seed: 32,
    });
    for (let i = 0; i < 13; i++) {
      const a = (i * Math.PI * 2) / 13;
      line(
        [69, 84 + (i % 3) * 4].map((r) => [
          sunX + r * Math.cos(a),
          141 + r * Math.sin(a),
        ]),
        "#efad1b",
      );
    }
    return;
  }
  ctx.translate(-185, -303);
  shape(
    [
      [202, 464],
      [284, 329],
      [362, 457],
    ],
    "#ffbf67",
  );
  shape(
    [
      [284, 329],
      [373, 338],
      [436, 445],
      [362, 457],
    ],
    "#ff9465",
  );
  shape(
    [
      [249, 462],
      [285, 377],
      [317, 460],
    ],
    ink,
  );
  line([
    [191, 472],
    [293, 315],
  ]);
  line([
    [275, 314],
    [371, 466],
  ]);
}
