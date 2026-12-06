/**
 * Motion easing, spring physics, and interpolation helpers (60fps precision).
 */

function clamp(v, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function progress(t, start, end) {
  if (end <= start) return t >= end ? 1 : 0;
  return clamp((t - start) / (end - start), 0, 1);
}

/**
 * Newton-Raphson Cubic Bezier solver matching CSS / After Effects cubic-bezier(x1, y1, x2, y2).
 */
function cubicBezier(x1, y1, x2, y2) {
  function sampleCurveX(t) {
    return (((1 - 3 * x2 + 3 * x1) * t + (3 * x2 - 6 * x1)) * t + 3 * x1) * t;
  }
  function sampleCurveY(t) {
    return (((1 - 3 * y2 + 3 * y1) * t + (3 * y2 - 6 * y1)) * t + 3 * y1) * t;
  }
  function sampleCurveDerivativeX(t) {
    return (3 * (1 - 3 * x2 + 3 * x1) * t + 2 * (3 * x2 - 6 * x1)) * t + 3 * x1;
  }
  function solveCurveX(x) {
    let t2 = x;
    for (let i = 0; i < 8; i++) {
      const xEst = sampleCurveX(t2) - x;
      if (Math.abs(xEst) < 1e-6) return t2;
      const d2 = sampleCurveDerivativeX(t2);
      if (Math.abs(d2) < 1e-6) break;
      t2 = t2 - xEst / d2;
    }
    let t0 = 0, t1 = 1;
    t2 = x;
    while (t0 < t1) {
      const xEst = sampleCurveX(t2);
      if (Math.abs(xEst - x) < 1e-6) return t2;
      if (x > xEst) t0 = t2;
      else t1 = t2;
      t2 = (t1 - t0) * 0.5 + t0;
    }
    return t2;
  }
  return function (x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    return sampleCurveY(solveCurveX(x));
  };
}

// Curated premium motion designer curves:
const easeOutQuint = cubicBezier(0.22, 1.0, 0.36, 1.0);
const easeOutExpo = cubicBezier(0.16, 1.0, 0.3, 1.0);
const easeInOutCubic = cubicBezier(0.65, 0.0, 0.35, 1.0);
const easeInOutQuart = cubicBezier(0.76, 0.0, 0.24, 1.0);
const easeOutBackSubtle = cubicBezier(0.22, 1.12, 0.36, 1.0);

/**
 * Critically / slightly under-damped analytical spring response [0 -> 1].
 */
function spring(t, start, { stiffness = 170, damping = 22, mass = 1 } = {}) {
  const dt = Math.max(0, t - start);
  if (dt <= 0) return 0;
  const w0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    const env = Math.exp(-zeta * w0 * dt);
    const val = 1 - env * (Math.cos(wd * dt) + ((zeta * w0) / wd) * Math.sin(wd * dt));
    return dt > 2.5 ? 1 : val;
  } else {
    const env = Math.exp(-w0 * dt);
    return 1 - env * (1 + w0 * dt);
  }
}

module.exports = {
  clamp,
  lerp,
  progress,
  cubicBezier,
  easeOutQuint,
  easeOutExpo,
  easeInOutCubic,
  easeInOutQuart,
  easeOutBackSubtle,
  spring,
};
