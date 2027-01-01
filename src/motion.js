/* A jointed, hand-drawn white dragon for Canvas 2D. Units are local design points.
   All surfaces use one rig. No image frames, pixel deformation or pose crossfades. */
'use strict'
window.Dragon = (() => {
  const { sin, cos, PI, abs, min, max, hypot, sqrt } = Math,
    TAU = 2 * PI
  const clamp = (x) => max(0, min(1, x)),
    ease = (x) => ((x = clamp(x)), x * x * (3 - 2 * x))
  const mix = (a, b, k) => a + (b - a) * k,
    wave = (t, period, phase = 0) => sin((t * TAU) / period + phase)

  const color = {
    line: '#332e50',
    edge: '#5f567d',
    shadow: '#a79eca',
    pale: '#dcd9f1',
    skin: '#ffebde',
    rose: '#ed9a9e',
    dark: '#173753',
    green: '#147e80',
    teal: '#50ddc4',
  }
  const { line, edge, shadow, pale, skin, rose, dark, green, teal } = color
  const white = '#fffbff',
    hair = '#f8f6ff',
    violet = '#6447b2'
  const names = [
    'stand',
    'stretch',
    'tea',
    'book',
    'yawn',
    'rub',
    'nap',
    'curl',
    'open',
    'ready',
    'type',
    'neck',
    'tired',
    'dizzy',
    'flop',
    'relief',
  ]
  const shifts = {
    stand: 1.06,
    stretch: 1.12,
    tea: 0.85,
    book: 0.96,
    yawn: 0.94,
    rub: 0.82,
    nap: 1.06,
    curl: 1.48,
    open: 0.94,
    ready: 0.74,
    type: 0.7,
    neck: 1.04,
    tired: 0.82,
    dizzy: 1.03,
    flop: 1.14,
    relief: 1.05,
  }
  // Scene targets in horizontal / vertical visual degrees, positive down.
  // Keys define fixations, never a sine-wave scan across an object.
  const attention = {
    stand: [
      23.8,
      [
        [0, 0, 0],
        [1.78, -26, -4],
        [3.47, -13, 6],
        [4.69, 0, 0],
        [7.58, 22, -9],
        [9.56, 9, -4],
        [10.51, 0, 0],
        [13.95, -18, 15],
        [15.86, 0, 0],
        [18.95, 29, 5],
        [20.77, 15, 1],
        [21.72, 0, 0],
      ],
    ],
    stretch: [
      5.9,
      [
        [0, -3, -4],
        [0.54, -11, -20],
        [2.2, 9, -14],
        [3.21, 2, 2],
        [4.2, 0, 0],
      ],
    ],
    tea: [
      9.65,
      [
        [0, -7, 32],
        [0.82, -2, 26],
        [1.8, 0, 14],
        [2.32, 0, -7],
        [3.25, 0, 8],
        [3.87, 2, 29],
        [4.88, 1, 32],
        [5.85, 19, 4],
        [7.47, 13, 1],
        [8.3, -7, 32],
      ],
    ],
    book: [
      4.9,
      [
        [0, -18, 26],
        [0.31, -9, 26],
        [0.57, 0, 26],
        [0.88, 7, 26],
        [1.18, 15, 26],
        [1.48, -17, 30],
        [1.77, -9, 30],
        [2.09, 2, 30],
        [2.38, 10, 30],
        [2.68, 16, 30],
        [2.98, -12, 33],
        [3.23, -3, 33],
        [3.49, 19, 27],
        [3.89, 9, 26],
        [4.22, -7, 25],
        [4.54, -18, 26],
      ],
    ],
    yawn: [
      3.72,
      [
        [0, 0, 2],
        [0.57, 0, -9],
        [1.5, -3, -15],
        [2.38, -4, 6],
        [3.17, 0, 2],
      ],
    ],
    rub: [
      4.9,
      [
        [0, -11, 12],
        [0.63, -8, 18],
        [2.75, 0, 21],
        [3.93, -11, 12],
      ],
    ],
    nap: [6, [[0, -5, 22]]],
    curl: [6, [[0, -3, 8]]],
    open: [
      4.5,
      [
        [0, -20, 34],
        [0.66, -15, 25],
        [1.05, 0, 18],
        [1.6, 1, 24],
        [4, -20, 34],
      ],
    ],
    ready: [
      6.7,
      [
        [0, 0, 17],
        [0.37, -16, 6],
        [1.17, 0, 1],
        [2.45, 0, 19],
        [3.47, -11, 18],
        [4.1, 10, 18],
        [5.75, 0, 17],
      ],
    ],
    type: [
      11.85,
      [
        [0, -9, 20],
        [0.49, 0, 20],
        [1.22, 9, 20],
        [1.58, 3, 32],
        [1.91, -9, 22],
        [2.75, -1, 22],
        [3.47, 8, 22],
        [4.16, 15, 22],
        [4.83, 1, 12],
        [5.3, -13, 20],
        [5.99, -6, 20],
        [6.53, 1, 21],
        [7.13, 8, 21],
        [7.48, -3, 34],
        [8.04, -9, 24],
        [8.64, 5, 23],
        [9.3, 11, 22],
        [9.93, 17, 23],
        [10.85, 0, 16],
        [11.44, -9, 20],
      ],
    ],
    neck: [
      5.3,
      [
        [0, 0, 19],
        [0.39, 17, 3],
        [1.06, 24, -6],
        [2.61, 6, 12],
        [3.4, 0, 19],
      ],
    ],
    tired: [
      8.3,
      [
        [0, -7, 22],
        [1.22, 6, 22],
        [2.32, 2, 30],
        [3.85, 1, 33],
        [5.11, -13, 19],
        [6.06, -5, 20],
        [6.84, 7, 21],
        [7.81, -7, 22],
      ],
    ],
    dizzy: [
      5.8,
      [
        [0, -6, 23],
        [1.38, 9, 27],
        [2.48, 0, 30],
        [4, 4, 22],
        [5, -6, 23],
      ],
    ],
    flop: [5, [[0, 0, 11]]],
    relief: [
      6,
      [
        [0, 0, 24],
        [0.69, 1, 7],
        [1.04, 0, -8],
        [2.14, 0, 1],
        [5.44, 0, 24],
      ],
    ],
  }
  const radians = PI / 180
  const rest = (a, b) => Math.max(-b, Math.min(b, a))
  function look(name, age, lag, duration) {
    const [period, frames] = attention[name],
      u = cycle(age - lag, period)
    let j = frames.length - 1
    while (j > 0 && frames[j][0] > u) --j
    const [at, x, y] = frames[j],
      last = frames[(j + frames.length - 1) % frames.length]
    const k = glide((u - at) / duration)
    let az = mix(last[1], x, k),
      alt = mix(last[2], y, k)
    // Vary the side and size of a quiet glance on later idle passes. Both
    // ends of this schedule are neutral so a new pass cannot introduce a cut.
    if (name === 'stand') {
      const pass = Math.floor((age - lag) / period)
      if (pass > 0) {
        az *= (pass % 2 ? -1 : 1) * (0.88 + 0.11 * sin(pass * 4.4))
        alt *= 0.8 + 0.16 * cos(pass * 2.9)
      }
    }
    return [az, alt]
  }
  function attentionPose(s, name, t, a) {
    const fastRead = name === 'book'
    const eyes = look(name, a, 0, 0.091)
    const focus = look(name, a, 0.082, fastRead ? 0.213 : 0.38)
    const upper = look(name, a, 0.175, fastRead ? 0.262 : 0.58)
    const asleep = clamp(s.asleep * 1.17)
    const factor = fastRead ? 0.31 : name === 'type' ? 0.32 : name === 'tired' ? 0.23 : 0.63
    const yaw = rest(focus[0] * factor, 17.5)
    const pitch = rest(focus[1] * (name === 'type' ? 0.49 : 0.55), 18.5)
    const offset = upper[0] * (fastRead ? 0.05 : name === 'type' ? 0.042 : 0.18)
    const down = upper[1] * 0.158
    const nod = gesture(cycle(a, 8.3), 2.5, 1.6, 1.2, 1.42)
    s.yaw = yaw * radians
    s.pitch = (pitch + (name === 'tired' ? 3.4 * nod : 0)) * radians
    s.torsoX = offset
    s.torsoDown = down
    s.spineRoll = -offset * 0.009
    s.gx = rest((eyes[0] - yaw) * 1.19, 17.5)
    s.gy = rest((eyes[1] - pitch) * 1.17, 17)
    s.focusX = eyes[0]
    s.focusY = eyes[1]
    s.vergence = clamp(eyes[1] / 33) * 2.05
    const squeeze = max(asleep, s.yawn * 0.99, s.happy * 0.95)
    // A paused glance, a line return or a typing break is preferable to a blink on contact.
    s.closure = max(squeeze, blink(name, a))
    s.wink = clamp(s.cushion * 1.12)
    s.left = 1 - max(s.closure, s.wink)
    s.right = 1 - s.closure
    s.chin = down * 1.3
    s.balance = 0
    s.heel = 0
    s.shoulderAsym = 0
    s.pageReach = 0
    if (name === 'stand') {
      const u = cycle(a, 23.8)
      s.tilt = 0
      s.balance = gesture(u, 4.88, 1.11, 3.61, 1.25) - gesture(u, 12.26, 1.04, 4.04, 1.22)
      s.heel = gesture(u, 5.46, 0.51, 2.45, 1.22) - gesture(u, 12.92, 0.61, 2.85, 0.96)
      s.lean = 6 * s.balance
      s.x = 4.8 * s.balance
      s.shoulderAsym = 2 * s.balance
      s.lx += 5 * s.balance + 1.45 * offset
      s.rx += 5 * s.balance + 1.45 * offset
      s.ly += down + 1.25 * s.balance
      s.ry += down - 1.25 * s.balance
    } else if (name === 'book') {
      const u = cycle(a, 4.9)
      const turning = [0, 2, 5, 7].includes(Math.floor(cycle(a, 49) / 4.9))
      const turn = turning ? gesture(u, 3.47, 0.48, 0.18, 0.62) : 0
      if (!turning) s.read = 0
      s.pageReach = turn
      s.rx = 329 - (turning ? 64 * gesture(u, 3.87, 0.52, 0, 0.45) : 0)
      s.ry = 367 - 58 * turn - (turning ? 26 * gesture(u, 3.92, 0.27, 0.14, 0.46) : 0)
      s.lx += turn * 4
      s.ly += turn * 3
      s.shoulderAsym = -6 * turn
      s.tilt = 0
      s.x = 0
      s.y = 6 + turn * 2
    } else if (name === 'type') {
      const assess = gesture(cycle(a, 11.85), 4.59, 0.31, 0.43, 0.4)
      s.lean = -1.8 * assess
      s.shoulderAsym = 0.75 * (s.rk - s.lk)
      s.tilt = 0.003 * assess
      s.ly += 0.6 * assess
      s.ry += 0.6 * assess
      s.chin += 1.5 * gesture(cycle(a, 11.85), 7.51, 0.2, 0.2, 0.23)
    } else if (name === 'tea') {
      s.shoulderAsym = 1.4 * s.happy
      s.lx += offset * 0.67
      s.rx += offset * 0.67
      s.ly += 4.4 * s.happy
      s.ry += 4.4 * s.happy
      s.chin -= 2.5 * s.happy
    } else if (name === 'open') {
      s.shoulderAsym = 4.5 * gesture(a, 0.26, 0.5, 0.25, 0.6)
    } else if (name === 'ready') {
      s.shoulderAsym = 5.2 * gesture(cycle(a, 6.7), 0.26, 0.48, 0.39, 0.78)
    } else if (name === 'neck') {
      s.shoulderAsym = -6 * gesture(cycle(a, 5.3), 0.05, 0.69, 1.21, 1.11)
    } else if (name === 'tired') {
      s.shoulderAsym = 4
      s.tilt *= 0.66
      s.ly += 6
    } else if (name === 'rub') {
      s.shoulderAsym = 4.5
      s.ly += 6
    } else if (name === 'curl') {
      s.tilt = -1.01 + 0.007 * breath(t * 0.855)
      s.chin = 1.1
    } else if (name === 'flop') {
      s.tilt = 0.24 + 0.006 * breath(t * 0.855)
      s.chin = 1
    } else if (name === 'relief') {
      s.ly += 2 * s.breathe
      s.ry += 2 * s.breathe
    }
  }
  // Measured blink profiles close more quickly than they reopen.
  // These scene-specific beat times are artistic choices, not biological constants.
  const blinkWindows = {
    stand: [23.8, 1.45, 5.03, 9.91, 10.28, 15.57, 19.96, 22.64],
    type: [23.7, 1.56, 4.91, 11.15, 16.92, 21.04],
    tea: [9.65, 4.54, 7.21],
    book: [9.8, 1.44, 7.84],
    tired: [8.3, 0.22, 2.04, 3.84, 6.4],
    ready: [6.7, 1.95, 4.82],
    open: [4.5, 1.77],
    neck: [5.3, 1.3, 3.2],
    dizzy: [5.8, 0.99, 2.32, 4.02],
  }
  function blink(name, age) {
    const plan = blinkWindows[name] || [10.9, 1.79, 5.37, 8.97]
    const u = cycle(age, plan[0])
    let value = 0
    for (let i = 1; i < plan.length; i++) {
      const loop = Math.floor(age / plan[0])
      const jitter = loop === 0 ? 0 : (name === 'stand' ? 0.22 : 0.049) * sin(2.183 * loop + 4.7 * i)
      const when = plan[i] + jitter
      const scale = name === 'tired' || name === 'dizzy' ? 1.58 : 1 + 0.08 * sin(i * 5.38 + loop)
      value = max(value, gesture(u, when - 0.094 * scale, 0.094 * scale, 0.024 * scale, 0.187 * scale))
    }
    return value
  }
  // Minimum jerk paths start and finish with zero velocity and acceleration.
  const glide = (x) => ((x = clamp(x)), x * x * x * (10 + x * (6 * x - 15)))
  const cycle = (t, period) => ((t % period) + period) % period
  function gesture(t, start, rise, hold, fall) {
    return glide((t - start) / rise) - glide((t - start - rise - hold) / fall)
  }
  function breath(t) {
    const u = cycle(t + 0.11 * wave(t, 13.1), 4.38)
    return 2 * gesture(u, 0, 1.83, 0.08, 2.34) - 1
  }
  // Bursts of keystrokes with separate contact, release, and thinking intervals.
  // Sign chooses a hand. Magnitude chooses the finger (index through ring).
  const rhythm = [
    [0.02, -1],
    [0.23, 2],
    [0.39, -2],
    [0.57, 1],
    [0.86, 3],
    [1.08, -1],
    [1.24, 1],
    [1.84, -2],
    [2.03, 1],
    [2.33, -1],
    [2.57, -3],
    [2.78, 2],
    [3.02, -2],
    [3.24, 1],
    [3.61, 3],
    [3.81, -1],
    [4.1, 1],
    [4.28, -2],
    [4.54, 2],
    [5.54, -1],
    [5.81, 1],
    [5.98, -3],
    [6.16, 2],
    [6.38, -2],
    [6.63, 1],
    [7.01, -1],
    [7.59, 1],
    [7.97, -1],
    [8.18, 3],
    [8.39, -3],
    [8.56, 1],
    [8.77, -1],
    [9.51, 2],
    [9.74, -1],
    [9.99, 1],
    [10.41, -2],
    [10.6, 2],
    [10.78, -1],
  ]
  function keys(a, slow = false) {
    const at = cycle(a, slow ? 5.76 : 11.85),
      l = [0, 0, 0],
      r = [0, 0, 0]
    const events = slow
      ? [
          [0.19, 1],
          [0.69, 2],
          [1.14, 1],
          [2.25, 3],
          [2.73, 1],
          [3.42, 2],
          [3.89, 1],
          [4.58, 1],
        ]
      : rhythm
    for (const [when, k] of events) {
      if (when > at) break
      if (at - when > 0.44) continue
      const f = abs(k) - 1
      const strength = slow
        ? gesture(at, when, 0.111, 0.06, 0.19)
        : gesture(at, when, 0.068 + 0.009 * f, 0.033, 0.118 + 0.008 * f)
      const side = k > 0 ? r : l
      side[f] = max(side[f], strength)
    }
    return { l0: l[0], l1: l[1], l2: l[2], r0: r[0], r1: r[1], r2: r[2], lk: max(...l), rk: max(...r) }
  }
  const hinge = { x: 256, y: 442 }
  function screen(lid) {
    const pitch = clamp(lid) * 1.805
    return { height: 93 * cos(pitch) + 94 * sin(pitch), width: 103 - 9 * cos(pitch) + 2 * sin(pitch) }
  }
  // The neck is the joint between the chin and the collar. Neutral alignment
  // compensates for the portrait's head tilt when facing the laptop.
  function neck(s) {
    const nod = s.tilt * 0.78
    const arm = 74 * (1 - 0.9 * s.side - 0.8 * s.shake)
    return {
      roll: nod,
      x: 256 + s.x + arm * sin(nod) + 1.2 * s.torsoX,
      y: 149 + 29 * s.sit + s.y + 15 * s.side + 12 * s.shake + arm * (1 - cos(nod)) + s.chin,
    }
  }
  function targets(name, t, a) {
    const hand = 0.68 * wave(t, 5.8) + 0.32 * wave(t, 9.7, -1.2),
      b = breath(t)
    const gaze = 0
    const s = {
      sit: 1,
      x: 0,
      y: 0,
      tilt: 0,
      lean: 0,
      breathe: 2.5 * b,
      wing: 0,
      fold: 0,
      tail: 0,
      left: 1,
      right: 1,
      gx: gaze,
      gy: 0,
      happy: 0,
      mouth: 0,
      smile: 1,
      blush: 0,
      brow: 0,
      swirl: 0,
      lx: 211,
      ly: 356,
      rx: 301,
      ry: 356,
      lturn: 0,
      rturn: 0,
      fist: 0,
      fingers: 0,
      lk: 0,
      rk: 0,
      l0: 0,
      l1: 0,
      l2: 0,
      r0: 0,
      r1: 0,
      r2: 0,
      typing: 0,
      cup: 0,
      book: 0,
      laptop: 0,
      lid: 0,
      grip: 0,
      read: 0,
      cushion: 0,
      hug: 0,
      side: 0,
      asleep: 0,
      raise: 0,
      shine: 0,
      steam: 0,
      breath: 0,
      dash: 0,
      yawn: 0,
      shake: 0,
      stress: 0,
      fan: 0,
    }
    const patch = (x) => Object.assign(s, x)
    const sleep = (power = 1) =>
      patch({
        asleep: power,
        fold: 0.82 * power,
        breathe: 5.4 * breath(t * 0.855) * power,
        left: 0,
        right: 0,
        happy: 0,
        smile: 0.44,
        blush: 0.58,
        breath: power,
        tail: -0.3,
        wing: 0.27,
      })
    if (name === 'stand') {
      const look = ease(0.5 + 0.56 * wave(t, 8.7))
      patch({
        sit: 0,
        gx: gaze + 5 * look - 2,
        gy: -1.5,
        tilt: 0.009 * hand + 0.025 * gesture(cycle(t, 13), 5.2, 0.79, 1.3, 0.82),
        x: 1.05 * wave(t, 8.6),
        lean: 1.05 * hand,
        lx: 248 + hand,
        ly: 309 + 1.9 * b,
        rx: 265 + hand,
        ry: 315 + 1.9 * b,
        lturn: 0.27,
        rturn: -0.22,
        wing: 1.15,
      })
    } else if (name === 'stretch') {
      const r = gesture(cycle(a, 5.9), 0.12, 1.35, 1.02, 1.44)
      patch({
        raise: r,
        x: 2 * hand,
        y: -11 * r,
        tilt: 0.032 * hand,
        lx: 137 - 12 * r,
        ly: 224 - 89 * r + 3 * hand,
        rx: 375 + 12 * r,
        ry: 224 - 89 * r - 3 * hand,
        fist: 0.94,
        left: 1 - r,
        right: 1 - r,
        happy: r,
        mouth: 5 + 14 * r,
        blush: 0.85,
        wing: 1.65,
        fan: 1,
      })
    } else if (name === 'tea') {
      const sip = gesture(cycle(a, 9.65), 0.53, 1.56, 1.24, 1.61)
      patch({
        cup: 1,
        steam: 1,
        tilt: 0.021 * sip + 0.007 * hand,
        y: 4 * sip,
        left: 1 - sip,
        right: 1 - sip,
        happy: sip,
        blush: 0.74,
        gy: 4 * (1 - sip),
        lx: 209 + 9 * sip,
        ly: 341 - 73 * sip + 3.8 * b,
        rx: 289 - 4 * sip,
        ry: 350 - 74 * sip + 3.8 * b,
        mouth: sip * 3,
        wing: 0.34,
        fold: 0.18,
      })
    } else if (name === 'book') {
      const r = (a % 4.9) / 4.9,
        position = (a % 1.27) / 1.27
      patch({
        book: 1,
        read: ease((r - 0.73) / 0.255),
        tilt: -0.018 + 0.013 * hand,
        x: -3,
        gy: 6,
        gx: -5 + 10 * (position < 0.86 ? position / 0.86 : 1 - ease((position - 0.86) / 0.14)),
        y: 9 + 1.9 * hand,
        wing: 0.62,
        fold: 0.36,
        lx: 180,
        ly: 366 + hand,
        rx: 329,
        ry: 367 - hand,
      })
    } else if (name === 'yawn') {
      const v = ease(0.53 + 0.55 * wave(a, 3.72, -1.33))
      patch({
        yawn: v,
        gy: 4,
        left: 0.66 * (1 - v),
        right: 0.66 * (1 - v),
        mouth: 3 + 23 * v,
        smile: 0.03,
        blush: 0.64,
        y: -10 * v + 4,
        tilt: -0.038 + 0.063 * v,
        lx: 229 + 14 * v,
        ly: 300 - 66 * v + 3.8 * b,
        rx: 313,
        ry: 387,
        wing: 0.2,
        fold: 0.45,
      })
    } else if (name === 'rub') {
      const q = wave(a, 0.81) * gesture(cycle(a, 4.9), 0.18, 0.7, 1.76, 0.5)
      patch({
        cushion: 1,
        y: 9,
        x: -13,
        tilt: -0.048 + 0.003 * q,
        left: 0,
        right: 0.47,
        gy: 3,
        gx: 1,
        smile: 0.05,
        blush: 0.8,
        mouth: 3,
        lx: 214 + 4.5 * q,
        ly: 217 + 3.8 * b + 2.3 * wave(a, 0.81, PI / 2),
        rx: 290,
        ry: 372,
        fist: 1,
        wing: 0.05,
        fold: 0.62,
      })
    } else if (name === 'nap') {
      sleep()
      const nod = Math.pow(0.5 + 0.5 * wave(a, 5.36), 3)
      patch({
        hug: 1,
        x: -10 - 7 * nod,
        y: 21 + 8 * nod,
        tilt: -0.052 - 0.067 * nod,
        lx: 202,
        ly: 338 + 9 * nod,
        rx: 300,
        ry: 339 + 6 * nod,
      })
    } else if (name === 'curl') {
      sleep(1)
      patch({
        side: 1,
        x: -52,
        y: 110,
        lean: 13,
        tilt: -0.86 + 0.008 * breath(t * 0.855),
        lx: 128,
        ly: 394,
        rx: 211,
        ry: 414,
        fold: 1,
      })
    } else if (name === 'relief') {
      const v = ease(0.5 + 0.5 * wave(a, 3.4, -1.55))
      patch({
        laptop: 1,
        lid: 1 - ease(a / 0.87),
        x: 1,
        y: -8 + 13 * v,
        tilt: 0.013 * hand,
        left: 0,
        right: 0,
        happy: 1,
        mouth: 10 * (1 - v) + 2,
        lx: 245,
        ly: 304 + 12 * v,
        rx: 267,
        ry: 309 + 12 * v,
        blush: 1,
        breath: v * 0.5,
        wing: 1.25,
        fold: 0.26,
      })
    } else {
      patch({
        laptop: 1,
        lid: 1,
        gx: -5,
        gy: 5,
        lx: 215,
        ly: 342,
        rx: 297,
        ry: 342,
        x: 0,
        y: 7,
        tilt: 0,
        wing: 0.36,
      })
      if (name === 'open') {
        const v = glide((a - 0.33) / 1.19)
        const edge = screen(v)
        patch({
          lid: v,
          grip: 1,
          tilt: 0.013 * hand,
          y: 10 - 9 * v,
          lx: hinge.x - edge.width + 18,
          ly: hinge.y - edge.height - 3,
          rx: 343,
          ry: 340,
          shine: 1 - v,
          dash: 0.25,
          wing: 0.66,
        })
      } else if (name === 'ready') {
        const punch = gesture(cycle(a, 6.7), 0.34, 0.52, 0.34, 0.73)
        patch({
          tilt: 0.012 + 0.025 * punch,
          y: 1 - 4 * punch,
          lx: 123 - 8 * punch,
          ly: 275 - 31 * punch,
          rx: 303,
          ry: 343 + b * 0.85,
          fist: 1,
          wing: 0.98,
          shine: 1,
          dash: 0.69,
        })
      } else if (name === 'type') {
        const k = keys(a)
        const glance = gesture(cycle(a, 11.85), 4.82, 0.32, 0.25, 0.4)
        patch({
          ...k,
          typing: 1,
          fingers: 1,
          lx: 214 + 1.35 * wave(a, 4.4) + 0.65 * wave(a, 2.7),
          ly: 342 + 2.15 * k.lk + 0.35 * b,
          rx: 298 + 1.28 * wave(a, 4.32, 1.1) - 0.75 * wave(a, 2.96),
          ry: 342 + 2.15 * k.rk + 0.35 * b,
          lturn: 0.13 - 0.027 * k.lk,
          rturn: -0.13 + 0.027 * k.rk,
          tilt: 0.0055 * hand + 0.008 * glance,
          breathe: 1.95 * b,
          y: 7 - 2 * glance,
          shine: 0.31,
          fan: 0.14,
          wing: 0.37,
          dash: 0.26,
        })
      } else if (name === 'neck') {
        const roll = gesture(cycle(a, 5.3), 0.06, 0.94, 0.8, 1.18)
        patch({
          tilt: 0.038 + 0.089 * roll,
          x: 1.7 * roll,
          y: 7 + 3 * roll,
          stress: 1,
          fold: 0.28,
          rx: 359 + 3 * wave(a, 1.44),
          ry: 270 + 7 * wave(a, 1.63),
          lx: 213,
          ly: 347 + 0.55 * b,
        })
      } else if (name === 'tired') {
        const k = keys(a, true)
        const droop = gesture(cycle(a, 8.3), 2.53, 1.4, 1.33, 1.35)
        patch({
          ...k,
          typing: 1,
          tilt: -0.14 - 0.026 * droop,
          x: -13,
          y: 28 + 4.5 * droop,
          lx: 188,
          ly: 276 + 4 * droop + 1.85 * b,
          rx: 298 + 1.5 * hand,
          ry: 343 + 1.7 * k.rk + 0.36 * b,
          rturn: -0.12 + 0.024 * k.rk,
          fingers: 0.88,
          stress: 1,
          fold: 0.62,
          wing: 0.18,
          breath: 0.58,
        })
      } else if (name === 'dizzy') {
        const d = gesture(cycle(a, 5.8), 0.18, 0.88, 0.32, 1.19)
        patch({
          x: -1 - 3 * d,
          y: 47 + 7 * d,
          tilt: 0.054 - 0.125 * d,
          lx: 213,
          ly: 344,
          rx: 355 + 1.9 * hand,
          ry: 374 + 1.32 * b,
          swirl: 1,
          stress: 1,
          wing: 0.02,
          fold: 0.73,
        })
      } else if (name === 'flop') {
        sleep(0.93)
        patch({
          x: 13,
          y: 88,
          lean: 4,
          tilt: 0.283 + 0.006 * breath(t * 0.855),
          lx: 220,
          ly: 363,
          rx: 303,
          ry: 365,
          lid: 1,
          shake: 1,
          fold: 0.94,
        })
      }
    }
    attentionPose(s, name, t, a)
    s.y += s.breathe
    if (name !== 'stand') s.tilt += 0.0021 * hand
    return s
  }
  class Animator {
    constructor(name = 'stand', clock = 0) {
      this.name = name
      this.born = clock
      this.from = null
      this.duration = 0
      this.greeting = null
      this.lastGreeting = -100
    }
    pose(t) {
      const time = max(0, t - this.born),
        s = targets(this.name, t, time)
      if (!this.from || time >= this.duration) return s
      const u = clamp(time / this.duration)
      const v = glide(u),
        arch = sin(PI * v),
        f = this.from
      // Feet settle first. Hands lead a change of task, head and hair settle last.
      for (const k in s) {
        let j =
          k === 'sit'
            ? glide(u * 1.08)
            : ['lx', 'ly', 'rx', 'ry', 'fist'].includes(k)
              ? glide(u * 1.07)
              : ['tilt', 'x', 'fold', 'side', 'shake'].includes(k)
                ? glide((u - 0.035) / 0.965)
                : v
        if (['book', 'cup', 'cushion', 'laptop', 'hug'].includes(k))
          j = s[k] < f[k] ? ease(u * 1.68) : ease((u - 0.2) / 0.8)
        if (['gx', 'gy', 'focusX', 'focusY', 'vergence'].includes(k)) j = glide(time / 0.105)
        if (['yaw', 'pitch'].includes(k)) j = glide((time - 0.08) / min(0.48, this.duration - 0.09))
        if (['torsoX', 'torsoDown', 'spineRoll', 'shoulderAsym', 'chin'].includes(k))
          j = glide((time - 0.17) / (this.duration - 0.17))
        if (['closure', 'wink'].includes(k)) j = glide(time / 0.34)
        if (['lx', 'ly', 'rx', 'ry', 'fist', 'grip'].includes(k))
          j = glide((time - 0.105) / (this.duration - 0.105))
        s[k] = mix(f[k] ?? 0, s[k], j)
      }
      const distance = (a, b) => min(1, hypot(f[a] - s[a], f[b] - s[b]) / 100)
      s.ly -= 12 * arch * distance('lx', 'ly')
      s.ry -= 12 * arch * distance('rx', 'ry')
      s.lx -= 5 * arch
      s.rx += 5 * arch
      s.y -= 5 * arch
      s.tilt += 0.008 * arch
      s.fold = clamp(s.fold + 0.058 * arch)
      s.lean += 3 * sin(TAU * v) * arch
      return s
    }
    cue(name, t) {
      if (name === this.name || !names.includes(name)) return
      this.from = this.pose(t)
      this.duration = max(shifts[name], this.name === 'curl' ? 1.34 : this.name === 'flop' ? 1.08 : 0)
      const aim = targets(name, t, 0)
      const reach = max(
        abs(this.from.rx - aim.rx),
        abs(this.from.ry - aim.ry),
        abs(this.from.ly - aim.ly),
        abs(this.from.lx - aim.lx),
      )
      this.duration = min(1.55, max(this.duration, 0.75 + reach * 0.0028))
      this.name = name
      this.born = t
    }
    // Respond once to an actual hover. Nothing follows the global cursor,
    // and sleep, sipping, yawning and eye rubbing take precedence.
    glance(t, offset) {
      if (t - this.lastGreeting < 5.8 || !['stand', 'type', 'ready', 'book', 'tired'].includes(this.name))
        return
      this.lastGreeting = t
      this.greeting = { at: t, x: rest(offset, 1) }
    }
    respond(p, t) {
      if (!this.greeting) return
      const a = t - this.greeting.at
      if (a > 2.12) {
        this.greeting = null
        return
      }
      const k = (1 - p.asleep) * (1 - p.side) * (1 - p.shake) * (1 - p.yawn) * (1 - p.cup) * (1 - p.pageReach)
      const eyes = gesture(a, 0, 0.106, 1.08, 0.17) * k
      const skull = gesture(a, 0.084, 0.39, 0.76, 0.57) * k
      const body = gesture(a, 0.21, 0.48, 0.6, 0.58) * k
      const v = this.greeting.x
      p.gx = mix(p.gx, 11 * v, eyes)
      p.gy = mix(p.gy, -5, eyes)
      p.vergence *= 1 - eyes
      p.yaw = mix(p.yaw, 0.18 * v, skull)
      p.pitch = mix(p.pitch, -0.049, skull)
      p.chin = mix(p.chin, -1, body)
      p.torsoX = mix(p.torsoX, 3.7 * v, body)
      p.spineRoll = mix(p.spineRoll, -0.02 * v, body)
      p.torsoDown = mix(p.torsoDown, -1.35, body)
      p.y += 1.55 * gesture(a, 0.64, 0.18, 0.04, 0.24) * k
    }
    draw(canvas, t, pose) {
      if (pose) this.cue(pose, t)
      const r = this.pose(t)
      this.respond(r, t)
      draw(canvas, r, t)
      return r
    }
  }

  let c
  const stock = new Map()
  function curve(d) {
    if (typeof d !== 'string') return d
    let p = stock.get(d)
    if (!p) {
      p = new Path2D(d)
      if (d.length < 900 && !d.includes('.') && stock.size < 430) stock.set(d, p)
    }
    return p
  }
  function path(d, f, o = line, w = 2.8) {
    const p = curve(d)
    if (f) {
      c.fillStyle = f
      c.fill(p)
    }
    if (o && w > 0) {
      c.strokeStyle = o
      c.lineWidth = w
      c.stroke(p)
    }
    return p
  }
  function fill(d, f) {
    return path(d, f, null)
  }
  function lineTo(d, o = line, w = 2.1) {
    return path(d, null, o, w)
  }
  function oval(x, y, a, b, f, o = null, w = 2.45, r = 0) {
    const p = new Path2D()
    p.ellipse(x, y, max(0, a), max(0, b), r, 0, TAU)
    return path(p, f, o, w)
  }
  function grad(x, y, xx, yy, ...arr) {
    const g = c.createLinearGradient(x, y, xx, yy)
    arr.forEach((v, i) => g.addColorStop(i / (arr.length - 1), v))
    return g
  }
  function group(x, y, r = 0, sx = 1, sy = sx) {
    c.save()
    c.translate(x, y)
    if (r) c.rotate(r)
    c.scale(sx, sy)
  }
  function end() {
    c.restore()
  }
  function step(f, fn) {
    if (f < 0.001) return
    c.save()
    c.globalAlpha *= min(1, f)
    fn()
    end()
  }
  function star(x, y, r, h, fc, oc = line, a = 0) {
    group(x, y, a)
    const p = new Path2D()
    for (let i = 0; i < 8; i++) {
      let u = ((i - 2) * PI) / 4
      p.lineTo(r * cos(u) * (i % 2 ? 0.39 : 1), h * sin(u) * (i % 2 ? 0.39 : 1))
    }
    p.closePath()
    path(p, fc, oc, r > 10 ? 2 : 1.15)
    end()
  }
  function gem(x, y, k = 1) {
    group(x, y, 0, k)
    path('M0 -12 L8 0L0 12L-8 0Z', '#28b39d', line, 1.8)
    fill('M0 -10L6 0L0 8Z', '#98ffdf')
    fill('M-5 0L0 -10L0 -1Z', white)
    end()
  }
  // The outer hair follows the skull while the long locks trail the spine.
  function locks(s, t, x, y) {
    const f = wave(t, 4.5) * 5
    group(
      x,
      y,
      0.2 * s.tilt - 0.075 * s.yaw,
      0.93,
      min(
        (490 - y) / 280,
        1 - 0.51 * s.side - 0.51 * s.shake - 0.11 * s.hug - 0.18 * s.swirl - 0.09 * s.stress,
      ),
    )
    path(
      'M-81 -23 Q-104 62 -116 110 C-170 166 -124 206 -158 232 Q-141 236 -130 226 Q-131 265 -90 266 Q-111 256 -106 244 C-71 280 -24 260 -14 241 Q41 272 91 251 Q74 260 78 272 Q119 267 128 238 Q150 246 159 227 C121 209 170 157 114 108 Q101 86 89 -16Z',
      grad(0, 31, 0, 267, '#aaa3ce', '#f4efff', '#cac3ed', '#b5b5df', '#8077af'),
    )
    for (const side of [-1, 1]) {
      group(0, 0, side * (0.018 * wave(t, 5.16, side * 0.3) + 0.006 * s.wing) - 0.045 * s.yaw, side, 1)
      path(
        'M68 17 C122 48 89 91 136 124 C180 164 122 194 160 201 Q128 210 119 185 C105 201 124 241 144 227 Q125 265 92 237 C49 201 106 174 75 136 Q62 115 64 62Z',
        grad(72, 65, 153, 203, hair, '#dbd6f4', '#fffaff', side > 0 ? '#c7b4ec' : '#83d7d6'),
        edge,
        2.55,
      )
      fill('M83 69 Q105 115 130 136 Q159 162 128 186 Q146 155 114 139Z', '#ffffffbf')
      lineTo('M121 144 Q139 160 120 183 M85 191 Q81 216 104 227', shadow, 2)
      group(71, 51, side * (0.016 * wave(t, 4.81, -1.2) + 0.0015 * f))
      path(
        'M-1 -25 C29 -4 9 40 33 71 Q58 105 12 133 C-5 151 -9 177 21 170 Q3 192 -23 163 Q-35 137 -2 113 C30 98 18 81 7 65 Q-14 38 -14 4Z',
        grad(-10, 4, 15, 174, '#fffafe', '#e3def4', '#fffaff', side === 1 ? '#bbadec' : '#8cedde'),
        edge,
        2.2,
      )
      lineTo('M9 9 Q1 34 21 66 M32 94 Q30 107 10 121', white, 3.6)
      end()
      end()
    }
    end()
  }
  // This is the head on the original 1254px transparent drawing. Keep every
  // facial feature in a single local coordinate system throughout every cue.
  let portrait = null,
    pending = null
  async function load(src) {
    if (portrait) return
    if (!pending)
      pending = (async () => {
        const img = new Image()
        if (!src) {
          const local = document.getElementById('dragonPortrait')
          if (local) src = local.src
          else {
            const response = await window.pywebview.api.dispatch('portrait', {})
            if (!response.ok) throw Error('Missing companion portrait')
            src = response.value
          }
        }
        img.src = src
        await img.decode()
        if (img.naturalWidth !== 1254 || img.naturalHeight !== 1254)
          throw Error('Unexpected artwork dimensions')
        portrait = img
      })().catch((err) => {
        pending = null
        throw err
      })
    await pending
  }
  const cutout = new Path2D(
    'M211 0 H1040 V455 L960 477 L978 538 L934 578 L906 491 L895 447 Q893 480 849 489 C851 528 847 572 806 601 Q776 663 848 664 C780 686 722 652 764 577 Q770 557 779 541 Q760 550 735 540 Q761 531 777 491 Q740 527 697 544 Q669 555 655 558 L605 558 Q559 556 531 544 Q521 553 505 555 Q449 555 404 526 Q385 512 367 515 L331 484 L315 518 L280 574 L253 552 L271 506 L228 483Z',
  )
  // The original portrait supplies the features and the iris texture.
  function lidOverlay(right, amount) {
    const w = clamp(amount)
    if (w < 0.004) return
    const mask = right
      ? 'M653 397 Q679 345 733 343 L743 336 L748 344 Q761 346 775 348 L777 340 L781 347 Q800 369 827 358 L839 369 Q802 381 781 419 Q779 440 740 445 L688 447 Q680 427 653 397Z'
      : 'M421 440 L443 436 L450 407 L462 405 Q481 407 478 389 L491 397 Q547 380 586 432 L584 466 L535 489 Q511 502 466 479 L445 461 L419 454Z'
    c.save()
    const cover = right
      ? grad(708, 337, 728, 449, '#ffe3dc', '#fff0e9', '#ffe0dc')
      : grad(522, 388, 535, 492, '#ffe5df', '#fff2ea', '#ffe1d9')
    c.clip(curve(mask))
    const a = right ? 342 : 389
    const x = right ? 742 : 511
    c.beginPath()
    c.moveTo(x - 113, a - 24)
    c.lineTo(x + 113, a - 24)
    c.lineTo(x + 113, a + 138 * w - 34)
    c.quadraticCurveTo(x, a + 168 * w, x - 113, a + 138 * w + 8)
    c.closePath()
    c.fillStyle = cover
    c.fill()
    end()
    const p = right
      ? [
          [666, 386],
          [714, 321],
          [754, 336],
          [801, 367],
        ]
      : [
          [452, 445],
          [483, 383],
          [539, 385],
          [579, 435],
        ]
    const q = right
      ? [
          [677, 406],
          [707, 426],
          [765, 409],
          [789, 379],
        ]
      : [
          [451, 429],
          [476, 464],
          [530, 473],
          [572, 442],
        ]
    const controls = p.map(([x, y], i) => [mix(x, q[i][0], w), mix(y, q[i][1], w)])
    step(ease(w * 3), () => {
      const path = new Path2D()
      path.moveTo(...controls[0])
      path.bezierCurveTo(...controls.slice(1).flat())
      lineTo(path, '#321f35', 9)
      const [x, y] = controls[right ? 3 : 0],
        dir = right ? 1 : -1
      lineTo(`M${x - dir * 9} ${y + 6}l${dir * 22} -9 M${x - dir * 18} ${y + 12}l${dir * 17} -1`, '#321f35', 4)
    })
  }

  // Eye apertures and iris samples use the original portrait's coordinates.
  // The irises sit behind both lash lines. The unchanged portrait is the neutral sample.
  const aperture = [
    'M473 444 Q489 407 524 407 Q554 403 580 433 Q580 452 570 469 Q543 487 505 484 Q482 474 473 444Z',
    'M677 395 Q690 356 728 356 Q764 356 783 382 Q772 428 748 438 Q722 443 699 440 Q681 421 677 395Z',
  ]
  const centerIris = [
    [541, 444, 39.3, 42.7],
    [722, 398, 40.2, 45.3],
  ]
  function irisLayer(side, s) {
    const [x, y, rx, ry] = centerIris[side]
    // Local texture axes are tilted in the source. Use the inverse bind rotation for gaze.
    const dx = s.gx + (side ? -1 : 1) * s.vergence,
      dy = s.gy
    if (abs(dx) + abs(dy) < 0.08) return
    const u = dx * levelCos + dy * levelSin,
      v = dy * levelCos - dx * levelSin
    c.save()
    c.clip(curve(aperture[side]))
    c.fillStyle = grad(x, y - 43, x + 8, y + 38, '#ada3b2', '#fcf5f8', '#fffaf5', '#fff')
    c.fillRect(x - 105, y - 85, 210, 170)
    c.save()
    const region = new Path2D()
    region.ellipse(x + u, y + v, rx, ry, -0.23, 0, TAU)
    c.clip(region)
    c.translate(x + u, y + v)
    const g = grad(-5, -39, 7, 41, '#122436', '#1f5761', '#72ccb2', '#a6eed5')
    c.fillStyle = g
    c.fillRect(-48, -49, 96, 98)
    // Only sample the iris from beneath the lashes. Its outline and highlights
    // stay on the original colored disk when the gaze crosses a lid boundary.
    const irisClip = side
      ? 'M-38 -4 Q-29 -39 3 -40 Q29 -40 39 -8 L44 42 L-30 43Z'
      : 'M-41 -7 Q-24 -39 6 -36 Q32 -35 39 -4 L41 37 L-40 43Z'
    c.clip(curve(irisClip))
    c.drawImage(portrait, x - 46, y - 48, 92, 96, -46, -48, 92, 96)
    end()
    c.strokeStyle = '#182139'
    c.lineWidth = 3.4
    c.stroke(region)
    end()
  }
  // The source eye centres are at (541,444) and (722,398). Their neutral
  // line is horizontal in head space, regardless of where the character looks.
  const level = Math.atan2(46, 181),
    levelCos = cos(level),
    levelSin = sin(level)
  const U = 210,
    V = 0,
    TW = 840,
    TH = 700,
    NX = 28,
    NY = 25
  const vertices = [],
    triangles = []
  for (let row = 0; row <= NY; row++)
    for (let col = 0; col <= NX; col++) {
      const u = (col * TW) / NX,
        v = (row * TH) / NY
      const dx = u + U - 632,
        dy = v - 330
      const x = dx * levelCos - dy * levelSin,
        y = dx * levelSin + dy * levelCos
      // Curved head surface in object space. Forehead and cheekbones sit in
      // front of the ears. Back hair, horns and bows turn behind the face.
      const rr = (x / 335) ** 2 + ((y - 9) / 307) ** 2
      const z = -92 + 246 * Math.exp(-1.04 * rr) + 16 * Math.exp(-((x / 55) ** 2 + ((y - 130) / 60) ** 2))
      const n = vertices.length
      vertices.push({ x, y, z, u, v, X: 0, Y: 0 })
      if (row && col) triangles.push(n - NX - 2, n - NX - 1, n, n - NX - 2, n, n - 1)
    }
  let surface = null
  function buffer(w, h) {
    const cv = document.createElement('canvas')
    cv.width = w
    cv.height = h
    const ctx = cv.getContext('2d', { willReadFrequently: true })
    ctx.imageSmoothingQuality = 'high'
    return { cv, ctx }
  }
  function prepareHead(width) {
    const n = Math.ceil(min(764, max(124, width * 0.85)))
    if (surface && surface.n === n) return surface
    const m = n <= 200 ? 0.25 : n <= 423 ? 0.5 : 1
    const tex = buffer(TW * m, TH * m),
      out = buffer(n, n)
    const storage = out.ctx.createImageData(n, n)
    const t = tex.ctx
    t.scale(m, m)
    t.translate(-U, 0)
    t.clip(cutout)
    t.drawImage(portrait, U, 0, TW, TH, U, 0, TW, TH)
    const mat = t.getImageData(0, 0, tex.cv.width, tex.cv.height)
    surface = { n, m, tex, out, storage, mat: mat.data, prev: '' }
    return surface
  }
  function eyesOnSurface(S, s) {
    const closed = window.Dragon.blink ? s.closure : 0
    const one = window.Dragon.blink ? max(closed, s.wink) : 0
    const cache = [one, closed, s.gx, s.gy, s.vergence].map((x) => Math.round(x * 50)).join(',')
    if (S.prev === cache) return
    S.prev = cache
    const old = c,
      ctx = S.tex.ctx
    const x = 410,
      y = 316,
      w = 440,
      h = 196
    c = ctx
    try {
      ctx.save()
      const box = new Path2D()
      box.rect(x, y, w, h)
      ctx.clip(box)
      ctx.clearRect(x, y, w, h)
      ctx.drawImage(portrait, U, 0, TW, TH, U, 0, TW, TH)
      irisLayer(0, s)
      irisLayer(1, s)
      lidOverlay(false, one)
      lidOverlay(true, closed)
    } finally {
      ctx.restore()
      c = old
    }
    const m = S.m,
      patch = ctx.getImageData((x - U) * m, y * m, w * m, h * m).data
    const rowBytes = w * m * 4
    for (let j = 0; j < h * m; j++)
      S.mat.set(patch.subarray(j * rowBytes, (j + 1) * rowBytes), ((y * m + j) * TW * m + (x - U) * m) * 4)
  }
  // Software textured triangle rasterizer. Orthographic projection keeps the
  // original line weights at desktop scale and works without GPU acceleration.
  function triangle(S, a, b, d) {
    const n = S.n,
      m = S.m,
      src = S.mat,
      dst = S.storage.data
    const ux = b.X - a.X,
      uy = b.Y - a.Y,
      vx = d.X - a.X,
      vy = d.Y - a.Y
    const det = ux * vy - uy * vx
    if (det < 0.00001) return
    const l = max(0, Math.floor(min(a.X, b.X, d.X))),
      r = min(n - 1, Math.ceil(max(a.X, b.X, d.X)))
    const t = max(0, Math.floor(min(a.Y, b.Y, d.Y))),
      bot = min(n - 1, Math.ceil(max(a.Y, b.Y, d.Y)))
    const dbx = vy / det,
      dby = -vx / det,
      ddx = -uy / det,
      ddy = ux / det
    const du = (b.u - a.u) * m,
      dv = (b.v - a.v) * m,
      eu = (d.u - a.u) * m,
      ev = (d.v - a.v) * m
    const w = TW * m,
      h = TH * m
    const baseU = a.u * m - 0.5,
      baseV = a.v * m - 0.5
    for (let y = t; y <= bot; y++) {
      let q = (l + 0.5 - a.X) * dbx + (y + 0.5 - a.Y) * dby,
        k = (l + 0.5 - a.X) * ddx + (y + 0.5 - a.Y) * ddy
      for (let x = l; x <= r; x++, q += dbx, k += ddx) {
        if (q < -0.000001 || k < -0.000001 || q + k > 1.000001) continue
        const u = baseU + du * q + eu * k,
          v = baseV + dv * q + ev * k
        const sx = u | 0,
          sy = v | 0
        if (u < 0 || v < 0 || sx >= w - 1 || sy >= h - 1) continue
        const i = (sy * w + sx) * 4,
          j = i + w * 4,
          off = (y * n + x) * 4
        if (!(src[i + 3] | src[i + 7] | src[j + 3] | src[j + 7])) continue
        const rx = u - sx,
          ry = v - sy
        const aa = (1 - rx) * (1 - ry) * src[i + 3],
          bb = rx * (1 - ry) * src[i + 7],
          cc = (1 - rx) * ry * src[j + 3],
          dd = rx * ry * src[j + 7]
        const alpha = aa + bb + cc + dd
        if (alpha < 0.45) continue
        const inv = 1 / alpha
        for (let e = 0; e < 3; e++)
          dst[off + e] = (aa * src[i + e] + bb * src[i + 4 + e] + cc * src[j + e] + dd * src[j + 4 + e]) * inv
        dst[off + 3] = alpha
      }
    }
  }
  function head(s, t, hx, hy) {
    if (!portrait) return
    const S = prepareHead(c.canvas.width)
    eyesOnSurface(S, s)
    const roll = neck(s).roll
    const sy = sin(s.yaw),
      cy = cos(s.yaw),
      sp = sin(s.pitch),
      cp = cos(s.pitch),
      sr = sin(roll),
      cr = cos(roll)
    // Apply pitch and yaw about the upper neck, then roll in the view plane.
    const pixels = S.n / 404,
      scale = 0.353 * pixels
    for (const p of vertices) {
      const y = (p.y - 88) * cp + p.z * sp + 88
      const z = p.z * cp - (p.y - 88) * sp
      const x = p.x * cy + z * sy
      p.X = S.n * 0.5 + scale * (x * cr - y * sr)
      p.Y = S.n * 0.5 + scale * (x * sr + y * cr)
    }
    S.storage.data.fill(0)
    for (let j = 0; j < triangles.length; j += 3)
      triangle(S, vertices[triangles[j]], vertices[triangles[j + 1]], vertices[triangles[j + 2]])
    S.out.ctx.putImageData(S.storage, 0, 0)
    c.save()
    c.imageSmoothingQuality = 'high'
    c.drawImage(S.out.cv, hx - 202, hy - 201, 404, 404)
    end()
  }
  // Shoulder motion travels to the outer spars, followed by a small recoil.
  function wingStroke(t) {
    const u = cycle(t, 18.7)
    return (
      gesture(u, 1.16, 0.75, 0.205, 0.82) -
      0.12 * gesture(u, 2.79, 0.29, 0.07, 0.56) +
      0.56 * gesture(u, 6.3, 0.56, 0.14, 0.67) +
      0.93 * gesture(u, 13.14, 0.84, 0.18, 0.83) +
      0.31 * gesture(u, 15.27, 0.51, 0.05, 0.76)
    )
  }
  function wingAngles(s, t, sign) {
    const a = t - (sign === 1 ? 0.035 : 0)
    const scale = (1 - 0.92 * s.asleep) * (0.75 + 0.38 * s.wing)
    const root = 0.125 * s.raise + 0.02 * s.fan + 0.014 * breath(a - 0.1) + scale * 0.116 * wingStroke(a)
    const tip =
      0.145 * s.raise + 0.018 * s.fan + 0.016 * breath(a - 0.24) + scale * 0.155 * wingStroke(a - 0.155)
    return { root, tip }
  }
  function wing(s, t, sign, x, y) {
    const { root, tip } = wingAngles(s, t, sign)
    const fold = s.fold,
      lag = tip - root
    const lift = 1.55 * lag + 0.1 * s.raise
    group(x + sign * 50, y + 28, (0.22 * fold - root) * sign, sign, 1)
    const tx = 82 + 7 * lift - 14 * fold,
      ty = -58 - 27 * lift + 50 * fold
    const ax = 158 - 34 * fold + 24 * lag,
      ay = 76 - 65 * lag + 25 * fold
    const d = `M0 12 Q68 ${-8 - 18 * lift} ${tx} ${ty}
 C${tx + 15} ${ty + 18} ${ax + 28} ${ay - 59} ${ax} ${ay}
 Q${ax - 20} ${ay - 33} ${ax - 36} ${ay + 14}
 Q${ax - 58} ${ay - 12} ${ax - 78} ${ay + 32}
 Q27 62 0 76Z`
    path(d, grad(100, ty, 67, ay + 13, white, hair, '#dad4ed', '#94cdc9'), line, 3.1)
    fill(
      `M${tx} ${ty + 7} Q${ax} ${ay - 40} ${ax - 3} ${ay - 6} Q${ax - 25} ${ay - 31} ${ax - 39} ${ay - 1} Q${ax - 34} ${ay - 40} ${tx} ${ty + 7}`,
      '#fff8',
    )
    lineTo(
      `M${tx} ${ty + 6} Q${ax - 37} ${ay - 45} ${ax - 36} ${ay + 13}
 M${tx} ${ty + 6} Q${ax - 64} ${ay - 25} ${ax - 78} ${ay + 30}`,
      edge,
      2.1,
    )
    lineTo(`M11 17 Q68 ${-8 - 18 * lift + 12} ${tx} ${ty + 7}`, shadow, 2)
    end()
  }
  // Transport the angles along a chain with fixed link lengths. A movement at
  // the base reaches the tuft later. The tail never telescopes between beats.
  function sweep(t) {
    const u = cycle(t, 19.74)
    return (
      0.85 * gesture(u, 0.42, 1.2, 0.32, 1.34) -
      0.45 * gesture(u, 3.21, 0.88, 0.24, 1.22) +
      0.44 * gesture(u, 7.11, 1.08, 0.28, 1.35) -
      0.73 * gesture(u, 11.19, 1.33, 0.34, 1.29) +
      gesture(u, 15.13, 1.36, 0.37, 1.5)
    )
  }
  function tailPoints(s, t) {
    const x0 = 253 + 28 * s.side,
      y0 = 344 + 50 * s.sit,
      x1 = 457 - 4 * s.side,
      y1 = 355 + 29 * s.sit,
      x2 = 475 - 4 * s.side,
      y2 = 459,
      x3 = 356 - 28 * s.side,
      y3 = 462
    let x = x0,
      y = y0,
      lastX = x,
      lastY = y
    const pts = []
    const awake = (1 - 0.86 * s.asleep) * (1 - 0.35 * s.stress)
    for (let i = 0; i <= 32; i++) {
      const u = i / 32,
        v = 1 - u
      const bx = v ** 3 * x0 + 3 * v * v * u * x1 + 3 * v * u * u * x2 + u ** 3 * x3
      const by = v ** 3 * y0 + 3 * v * v * u * y1 + 3 * v * u * u * y2 + u ** 3 * y3
      const delay = t - 0.89 * u
      const angle =
        (0.021 + 0.29 * u * u) * awake * sweep(delay) + (0.008 + 0.022 * u) * wave(delay, 6.26, -0.4)
      const dx = bx - lastX,
        dy = by - lastY
      x += dx * cos(angle) - dy * sin(angle)
      y += dx * sin(angle) + dy * cos(angle)
      lastX = bx
      lastY = by
      pts.push([x, y, 0, 27 * (1 - u ** 1.75) + 1])
    }
    for (let i = 0; i < pts.length; i++) {
      const a = pts[max(0, i - 1)],
        b = pts[min(32, i + 1)]
      pts[i][2] = Math.atan2(b[1] - a[1], b[0] - a[0])
    }
    return pts
  }
  function tail(s, t) {
    const pts = tailPoints(s, t),
      L = [],
      R = []
    for (const [x, y, angle, r] of pts) {
      const dx = -sin(angle) * r,
        dy = cos(angle) * r
      L.push([x + dx, y + dy])
      R.push([x - dx, y - dy])
    }
    const ribbon = (a, b, fc, oc) => {
      let p = new Path2D()
      for (const pt of a) p.lineTo(...pt)
      for (let i = b.length - 1; i >= 0; --i) p.lineTo(...b[i])
      p.closePath()
      path(p, fc, oc, 2.85)
    }
    for (let i = 6; i < 26; i += 4) {
      const [x, y, a, r] = pts[i]
      group(x, y, a, r / 26)
      path('M-14 -18Q-8 -44 22 -39Q10 -31 18 -16Z', '#f1edff', edge, 2.4)
      end()
    }
    ribbon(L, R, grad(322, 318, 402, 473, hair, '#d5cfee', white, '#afa8d4'), line)
    ribbon(
      L,
      pts.map(([x, y]) => [x, y]),
      grad(300, 360, 418, 455, '#60b5b3', '#c6fff0', '#6fc5c4'),
      null,
    )
    for (let i = 10; i < 31; i += 3) {
      let [x, y, a, r] = pts[i]
      group(x, y, a, r / 26)
      lineTo('M0 0Q-6 10 3 23', '#548c99', 1.8)
      end()
    }
  }
  function boot(x, y, r) {
    group(x, y, r)
    path(
      'M-19 -33Q0 -27 19 -33 L21 -7Q25 13 14 19 Q-15 26 -22 14Q-25 -2 -19 -12Z',
      grad(0, -30, 0, 24, white, '#c3c0e3', white, '#b4acce'),
      line,
      2.6,
    )
    lineTo('M-22 12Q-4 22 20 12', edge, 2)
    lineTo('M-19 -19L0 -12L20 -19', green, 2)
    gem(0, -11, 0.69)
    oval(-8, 3, 7, 3, '#ffffffb0')
    end()
  }
  function legs(s, t, cx, cy) {
    const k = s.sit,
      sl = s.side
    for (let sign of [-1, 1]) {
      const x = 257 + sign * (23 + 26 * k) + sl * (102 + 13 * sign),
        dy = 463 - sl * (13 - sign * 15) - k * 2 + 0.34 * k * wave(t, 5.31, sign) - 5 * max(0, -sign * s.heel)
      const p = new Path2D()
      p.moveTo(cx + sign * 21, cy + 71)
      p.quadraticCurveTo(cx + sign * (19 + k * 57), cy + 111 - 36 * k, x, dy - 6)
      lineTo(p, line, 40)
      lineTo(p, grad(0, 390, 0, 456, shadow, hair), 35)
      boot(x, dy, sign * (0.035 + k * 0.43 + 0.13 * max(0, -sign * s.heel)) + sl * 0.76)
    }
  }
  function outfit(s, t, cx, cy) {
    group(cx, cy, -0.045 * s.side + s.spineRoll + 0.003 * s.shoulderAsym)
    const r = 15 * s.sit - 12 * s.side
    const f = 2.5 * wave(t, 3.45)
    // Skirt with a separate lace underskirt, pleats and scalloped hem.
    group(0, 80, 0, 1 + 0.2 * s.sit, 1 - 0.18 * s.side)
    path(
      `M-38 -7L-99 ${58 + r} Q-106 ${79 + r} -83 ${76 + r}
 Q-73 ${92 + r} -56 ${81 + r} Q-44 ${99 + r} -25 ${87 + r} Q-4 ${102 + r} 15 ${88 + r}
 Q33 ${100 + r} 48 ${81 + r} Q64 ${94 + r} 77 ${77 + r} Q100 ${85 + r} 101 ${62 + r} L45 -5Z`,
      grad(0, -15, 5, 99, white, '#cbc7e4', '#887fb4'),
      line,
      2.9,
    )
    const dress = `M-39 -10 Q-63 1 ${-104 + f} ${62 + r} Q-91 ${75 + r} -72 ${67 + r} Q-60 ${82 + r} -39 ${76 + r} Q-5 ${88 + r} 25 ${76 + r} Q55 ${87 + r} 69 ${66 + r} Q88 ${73 + r} ${104 + f} ${59 + r} Q65 0 38 -10 Z`
    path(dress, grad(0, 0, 0, 92, '#cec9eb', '#fffaff', '#f5f8ff', '#c5c6e7'), line)
    for (let sign of [-1, 1]) {
      group(0, 0, 0, sign, 1)
      fill(
        `M17 0L39 ${75 + r} Q33 ${74 + r} 20 ${74 + r} Q31 ${60 + r} 17 0 M36 4L71 ${66 + r} L56 ${66 + r}Q56 ${40 + r} 36 4`,
        '#b5b2d984',
      )
      lineTo(`M18 6L38 ${74 + r} M39 6Q57 ${32 + r} 70 ${68 + r}`, '#958db9', 1.65)
      end()
    }
    lineTo(
      `M-97 ${53 + r}Q-84 ${62 + r} -66 ${56 + r} Q-51 ${72 + r} -32 ${63 + r} Q0 ${74 + r} 24 ${64 + r}Q52 ${75 + r} 66 ${54 + r} Q81 ${61 + r} 96 ${50 + r}`,
      '#457585',
      2.65,
    )
    end()
    path(
      'M-57 1 Q-38 -16 0 -12 Q38 -16 57 1 Q46 54 38 72 L50 97 Q4 93 0 86 Q-23 98 -50 97L-38 70Z',
      grad(0, 4, 0, 94, hair, '#cdc6ea', '#fefbff'),
      line,
    )
    path('M-37 22 L-28 76 L0 95 L28 76 L36 22Z', grad(0, 28, 0, 87, green, dark), edge, 2)
    for (let side of [-1, 1]) {
      group(0, 0, 0, side, 1)
      path('M45 -7 Q58 8 75 19 L59 27 L57 36 Q32 34 5 15 L9 -8Z', white, edge, 2.4)
      lineTo('M11 12Q33 26 60 28', '#6f9ea8', 2)
      path('M4 20Q21 42 10 73L22 66L32 70Q17 36 19 21Z', '#477582', line, 2)
      path('M0 10 Q21 -5 38 5L31 26 Q21 35 0 16Z', grad(0, 3, 34, 25, '#87d6c3', '#1b626c', dark), line, 2.5)
      lineTo('M10 13L25 8 M12 15L27 19', '#8dc7c0', 1.8)
      end()
    }
    gem(0, 14, 1.23)
    lineTo('M-36 72 Q0 82 37 72', line, 5)
    lineTo('M-36 71 Q0 80 37 71', '#4d9591', 2.6)
    gem(0, 76, 0.69)
    end()
  }
  function sleeve(sign, s, ox, oy, wx, wy, lower) {
    // Two-link IK. Keep elbows outside the bodice and fold sleeves toward the wrist.
    const dx = wx - ox,
      dy = wy - oy,
      d = max(1, hypot(dx, dy))
    const bend = min(56, sqrt(max(0, 76 * 76 - 0.25 * d * d))) + 0.05 * d
    const ex = (ox + wx) / 2 + sign * (0.4 + 0.56 * abs(dy / d)) * bend + sign * 10
    const ey = (oy + wy) / 2 + abs(dx / d) * bend + 8
    const arm = Math.atan2(ey - oy, ex - ox)
    const upper = hypot(ey - oy, ex - ox)
    if (!lower) {
      group(ox, oy, arm)
      path(
        `M-10 -17 Q-21 1 -10 18 Q4 24 ${upper} 21 Q${upper + 21} 20 ${upper + 20} -2 Q${upper + 19} -20 ${upper} -21Z`,
        grad(0, -22, 0, 20, '#c7c2e6', '#fffaff', '#dddaf2'),
        line,
        2.55,
      )
      fill('M8 -13Q31 -23 51 -12Q30 -14 8 -8Z', '#fff9')
      lineTo('M7 -18 Q0 -5 6 17 M13 -16 Q6 1 12 19', '#a69fc5', 1.7)
      end()
      return
    }
    const r = Math.atan2(wy - ey, wx - ex),
      len = max(28, hypot(wx - ex, wy - ey))
    group(wx, wy, r)
    const up = `M-13 -26 Q${-len * 0.9} -33 ${-len - 13} -13 Q${-len - 24} 4 ${-len - 12} 16 Q${-len + 4} 25 -13 26Z`
    path(up, grad(0, -27, 0, 27, '#bebada', '#fefbff', '#ede9fd', '#b4b0d1'), line, 2.65)
    fill(`M${-len - 6} -5 Q${-len + 1} -19 -18 -15 Q${-len + 10} -11 ${-len - 6} -5Z`, '#fff')
    lineTo('M-25 -19 Q-32 -11 -31 2 M-38 20 L-43 10', '#b6adcc', 1.7)
    lineTo('M-26 -26 Q-20 0 -26 26', edge, 1.8)
    path(
      'M-21 -27L-4 -25Q3 1 -4 25 L-21 27Q-13 0 -21 -27Z',
      grad(0, -22, 0, 20, dark, '#47717a', dark),
      line,
      2.25,
    )
    lineTo('M-19 -26Q-11 -2 -19 26', '#a1e7d4', 2)
    gem(-11, -11, 0.48)
    end()
  }
  function hand(sign, s, x, y, r, fist, typing, beat) {
    group(x, y, r, sign, 1)
    if (typing > 0.4) {
      const finger = sign < 0 ? 'l' : 'r'
      path(
        'M-20 0Q-17 -12 -2 -11 Q16 -14 20 -2 Q22 3 18 9 L-14 10 Q-23 8 -20 0Z',
        grad(0, -11, 0, 12, '#fff2e6', '#ffdbc9'),
        line,
        2,
      )
      oval(-16.8, 5.5, 6, 5.1, skin, '#b97179', 1.45, -0.43)
      for (let j = 2; j >= 0; j--) {
        const press = s[finger + j]
        const x = (j - 1) * 10.4
        const reach = (j === 1 ? 14 : j === 0 ? 13 : 11) + 7.6 * press
        const mid = reach - 3.5
        path(
          `M${x - 5} 2 Q${x - 6} 6 ${x - 5.3} ${mid - 2} Q${x - 3} ${reach + 2} ${x + 1} ${reach} Q${x + 5} ${reach - 1} ${x + 5} ${mid} L${x + 5} 3`,
          grad(0, 1, 0, reach, '#ffe5d6', '#fff1e3', '#f9bfb2'),
          '#ab6871',
          1.35,
        )
        lineTo(`M${x - 2} ${reach - 3}L${x + 2} ${reach - 3}`, '#fff5ef', 1.2)
      }
    } else {
      path(
        'M-15 -6Q-13 -18 1 -15 Q19 -14 17 5 Q10 22 -4 17Q-19 15 -15 -6Z',
        grad(0, -15, 4, 19, skin, '#fff2df', '#e9aa98'),
        line,
        2.35,
      )
      lineTo('M-9 5Q-6 11 -6 15 M-2 5L1 16M6 4L9 13', '#cc8178', 1.55)
      group(-10, -6, 0.48 - fist * 0.78)
      path('M4 9Q-11 4 -6 -7Q-3 -12 3 -8 L9 2', skin, '#ac5e60', 1.85)
      end()
    }
    end()
  }

  // Rear view. The base and lid share a horizontal hinge on the same centreline.
  function laptop(s, t) {
    group(hinge.x, hinge.y + (1 - s.laptop) * 24, 0, 0.78 + 0.22 * s.laptop)
    path(
      'M-105 -3 L-95 -87 Q-94 -94 -87 -94 H87 Q94 -94 95 -87 L105 -3 Q107 6 95 7 H-95 Q-107 6 -105 -3Z',
      grad(0, -94, 0, 8, '#b2add5', '#77729d', '#444366'),
      line,
      2.65,
    )
    path('M-86 -89 H86 L92 -48 H-92Z', '#343452', line, 1.85)
    for (let row = 0; row < 5; row++) {
      const w = 11.8 + row * 0.2
      for (let i = 0; i < 14; i++) {
        const x = (i - 6.5) * w,
          y = -85 + 8 * row
        const j = i < 7 ? 4 - i : i - 9
        const press = row === 1 && j >= 0 && j < 3 ? s[(i < 7 ? 'l' : 'r') + j] : 0
        group(x, y + press * 1.65)
        path(
          'M-4.5 -2 H4.5 L5 2 Q5 3 4 3 H-4 Q-5 3 -5 2Z',
          press > 0.52 ? '#79ffdc' : press > 0.1 ? '#8fc9d4' : '#a09ac2',
          null,
        )
        end()
      }
    }
    lineTo('M-99 2H99', '#bbb7df', 2.4)
    end()
  }
  function lid(s, t) {
    group(hinge.x, hinge.y + (1 - s.laptop) * 24, 0, 0.78 + 0.22 * s.laptop)
    const { height: h, width: w } = screen(s.lid)
    const outline = `M-101 1 L${-w} ${-h + 8} Q${-w} ${-h} ${-w + 9} ${-h} H${w - 9} Q${w} ${-h} ${w} ${-h + 8} L101 1 Z`
    path(outline, grad(-64, -h, 39, 0, '#71699c', '#57527f', '#403e65'), line, 3)
    lineTo(`M${-w + 8} ${-h + 3.5} H${w - 8}`, '#a7a1cf', 1.8)
    lineTo('M-102 1H102', line, 3.8)
    lineTo('M-41 4H41', '#c3c1ed', 2)
    group(0, -h * 0.5, 0, 0.98, 0.68 + 0.26 * s.lid)
    lineTo('M-13 -9 L-2 0 L-13 9 M3 9 H16', '#7ffcdc', 4.3)
    end()
    end()
  }
  function cup(s, t) {
    const x = (s.lx + s.rx) * 0.5,
      y = s.ly - 7
    group(x, y, -0.03 * sin(1.32 * t), 0.57 + 0.43 * s.cup)
    for (let sign of [-1, 1]) {
      const u = (t * 0.47 + sign * 0.26) % 1
      step(0.66 * sin(PI * u) ** 2, () =>
        lineTo(`M${sign * 11} ${-12 - u * 22} q${sign * 12} -13 2 -22 q-7 -7 ${4 * sin(t * 2)} -20`, '#fff', 4),
      )
    }
    oval(32, 2, 16, 13, null, line, 6)
    oval(32, 2, 16, 13, null, '#acf5e4', 3.2)
    path(
      'M-35 -14L-27 13 Q-19 31 14 25 Q28 21 31 10 L35 -14Z',
      grad(-36, 7, 37, 1, '#258389', '#75e4c6', '#bcf7da', '#359b99'),
      line,
      2.45,
    )
    oval(0, -14, 35, 8, '#e1fff6', line, 2.1)
    oval(0, -13, 30, 4, '#865139')
    star(0, 5, 7, 9, white, null)
    end()
  }
  function book(s, t) {
    group(255, 373 + 2.6 * wave(t, 3), 0.03 * wave(t, 2.56), 0.64 + 0.36 * s.book)
    for (let side of [-1, 1]) {
      group(0, 0, 0, side, 1)
      path('M0 -46Q25 -68 74 -69 L75 20Q33 16 0 42Z', '#ffefd1', line, 2)
      lineTo('M1 -41Q28 -61 73 -64', '#b19c83', 1.6)
      path(
        'M0 -37Q26 -55 79 -58L73 28Q30 28 0 46Z',
        grad(0, -37, 74, 11, '#39325f', '#63578a', '#443e72'),
        line,
        2.6,
      )
      lineTo('M6 -32Q28 -47 72 -52L66 21Q32 21 6 36Z', '#a599c9', 1.55)
      gem(42, -9, 1.23)
      end()
    }
    const u = s.read * PI,
      xx = 72 * cos(u)
    if (s.read > 0 && s.read < 1) {
      path(
        `M0 -44 Q${xx * 0.26} ${-62 - 31 * sin(u)} ${xx} ${-67 - 27 * sin(u)} Q${xx * 0.25} -54 0 -38Z`,
        '#fff8e6',
        edge,
        1.6,
      )
    }
    end()
  }
  function effects(s, t, x, y) {
    step(s.dash, () => {
      for (const sign of [-1, 1]) {
        group(x + sign * 148, y - 24, 0.075 * sin(4 * t), sign, 1)
        for (let i = 0; i < 2; i++) {
          group(0, 0, i * 0.4 - 0.6)
          const e = wave(t, 0.85, i)
          path(`M-3 -3L${13 + 4 * e} -6L${14 + 4 * e} 1L0 3Z`, '#ffda53', line, 2)
          end()
        }
        end()
      }
    })
    step(s.shine, () => {
      star(80, 137 + 5 * wave(t, 1.45), 10 + 3 * cos(4 * t), 19, '#ffe587', line, 0.14 * sin(2 * t))
      star(54, 169 + 4 * wave(t, 1.6), 6, 10, '#fff3a3', line, -0.11)
    })
    step(s.stress * (1 - s.swirl), () => {
      group(x + 100, y + 5 + 6 * wave(t, 2.16))
      path('M0 -5Q16 14 2 20Q-16 21 0 -5Z', '#92e9f5', edge, 2)
      oval(-2, 13, 2, 4, white)
      end()
    })
    step(s.shake + s.swirl * 0.68, () => {
      group(x - 51 + 10 * wave(t, 2.28), y - 148 + 8 * wave(t, 2.6), 0.25 * sin(3 * t))
      lineTo('M-6 19 Q-9 10 1 6 C28 -4 5 -21 -10 -6 C-28 12 21 5 7 -6 Q2 -9 -3 -4', violet, 3.5)
      end()
    })
    if (s.breath > 0.01) {
      let f = (t / 5.12 + 0.51) % 1
      step(s.breath * sin(PI * f) ** 2, () => {
        let xx = x - 110 - 19 * f,
          yy = y + 30 - 41 * f
        oval(xx, yy, 9 + 12 * f, 8 + 10 * f, '#dcfbffbd', '#6a87ac', 1.8)
        oval(xx - 4, yy - 4, 4, 3, white)
        oval(xx - 17, yy - 18, 4, 4, '#fff', edge, 1.45)
      })
    }
  }
  function draw(canvas, s, t) {
    c = canvas.getContext('2d', { willReadFrequently: true })
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, canvas.width, canvas.height)
    c.scale(canvas.width / 512, canvas.height / 512)
    c.lineCap = c.lineJoin = 'round'
    const cx = 256 + s.lean + 0.32 * s.x + s.torsoX,
      cy = 232 + 35 * s.sit + 0.5 * s.breathe + 0.28 * s.y + s.torsoDown
    const { x: hx, y: hy } = neck(s)
    tail(s, t)
    for (let sign of [-1, 1]) wing(s, t, sign, cx, cy)
    locks(s, t, hx, hy)
    legs(s, t, cx, cy)
    // Leave a small visible neck and two loose temple strands above the ribbon.
    group(cx, cy)
    path(
      'M-14 -42 Q-10 -18 -25 -10 L0 12 L26 -10 Q10 -18 14 -42Z',
      grad(0, -28, 0, 10, '#ac707b', '#ffd4c6', '#fff3ec'),
      edge,
      1.75,
    )
    end()
    outfit(s, t, cx, cy)
    step(ease(s.side * 1.38), () => {
      group(185, 438 + (1 - s.side) * 10, -0.1, 0.62 + 0.38 * s.side)
      path(
        'M-117 -32Q-127 -57 -83 -46Q-16 -71 70 -49Q122 -61 109 -21 Q141 19 117 39 Q94 53 82 42Q4 65 -88 40Q-127 55 -118 12Z',
        grad(0, -54, 0, 55, white, '#ccbbf0', '#9484c4'),
        line,
        3,
      )
      lineTo('M-106 -24Q-74 -12 -21 -14M-81 41Q-49 16 3 32', '#a996cb', 2)
      end()
    })
    step(s.cushion, () => {
      group(251, 360 + (1 - s.cushion) * 28, 0.025 * wave(t, 5.5))
      path(
        'M52 -79 C-43 -91 -49 42 61 60 C5 117 -121 38 -75 -49 Q-39 -121 52 -79Z',
        grad(-80, -40, 60, 30, '#80bdbd', '#aeffdf', '#69c8b3'),
        line,
        3,
      )
      lineTo('M-43 -57Q-74 -30 -59 8', '#f0fff4', 4)
      end()
    })
    step(s.hug, () => {
      group(cx, 384 + 2.25 * breath(t * 0.855), -0.09 + 0.011 * breath(t * 0.855))
      path(
        'M-89 31 C-133 -54 -13 -100 75 -34 Q87 -38 84 -47 Q101 -40 94 -21Q130 30 53 61C105 -31 -63 -39 -57 33Z',
        grad(0, -58, 0, 41, '#fff', '#e9e8ff', '#89d8c7'),
        edge,
        2.8,
      )
      lineTo('M-74 -13Q-21 -61 60 -23', '#accac8', 2)
      end()
    })
    step(ease(s.laptop * 1.45), () => laptop(s, t))
    const lip = screen(s.lid),
      relative = 0.78 + 0.22 * s.laptop
    const grip = glide(s.grip) * glide(s.laptop)
    const left = [
        mix(s.lx, hinge.x - (lip.width - 18) * relative, grip),
        mix(s.ly, hinge.y + (1 - s.laptop) * 24 - lip.height * relative - 4, grip),
      ],
      right = [s.rx, s.ry]
    const arms = (lower) => {
      sleeve(-1, s, cx - 45 + s.torsoX * 0.3, cy + 13 - s.shoulderAsym, ...left, lower)
      sleeve(1, s, cx + 45 + s.torsoX * 0.3, cy + 13 + s.shoulderAsym, ...right, lower)
    }
    const hands = () => {
      hand(-1, s, ...left, s.lturn - 0.14, s.fist, s.fingers * (1 - s.stress), s.lk)
      hand(1, s, ...right, s.rturn + 0.14, 0, s.fingers, s.rk)
    }
    arms(false)
    head(s, t, hx, hy)
    arms(true)
    step(s.cup, () => cup(s, t))
    step(s.book, () => book(s, t))
    hands()
    step(ease(s.laptop * 1.45), () => lid(s, t))
    step(grip, () => {
      group(left[0], left[1] + 5)
      for (let j = 0; j < 3; j++) oval(-9 + 8.5 * j, 2, 4.75, 7 - j * 0.45, skin, '#9e6369', 1.45)
      end()
    })
    effects(s, t, hx, hy)
  }
  return {
    Animator,
    names,
    targets,
    draw,
    load,
    blink: true,
    geometry: { keys, neck, wingAngles, tailPoints, screen, hinge, look, blink, level },
  }
})()
