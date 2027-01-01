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
  function blink(t) {
    let f = t % 10.8
    let d = min(...[1.42, 4.89, 5.23, 9.18].map((v) => abs(f - v)))
    return ease((d - 0.022) / 0.102)
  }
  // Stay on a continuous clock for the wings, hair and tail. Only gestures restart at a cue.
  function targets(name, t, a) {
    const hand = wave(t, 2.48),
      b = wave(t, 3.15),
      tap = TAU * a * 3.12
    const gaze = wave(t, 6.7) * 2.2 + 1.5 * wave(t, 3.29)
    const s = {
      sit: 1,
      x: 0,
      y: 0,
      tilt: 0,
      lean: 0,
      breathe: 3.8 * b,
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
      cup: 0,
      book: 0,
      laptop: 0,
      lid: 0,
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
        breathe: 7.7 * wave(t, 4.35) * power,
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
        tilt: 0.046 * wave(t, 5.1),
        x: 3 * wave(t, 4.75),
        lean: 2 * hand,
        lx: 248 + 2 * hand,
        ly: 309 + 1.9 * b,
        rx: 265 + hand,
        ry: 315 + 1.9 * b,
        lturn: 0.27,
        rturn: -0.22,
        wing: 1.15,
      })
    } else if (name === 'stretch') {
      const r = ease(0.5 + 0.58 * wave(a, 3.65, -1.28))
      patch({
        raise: r,
        x: 5 * wave(t, 4),
        y: -11 * r,
        tilt: 0.075 * hand,
        lx: 123 - 15 * r,
        ly: 224 - 113 * r + 6 * hand,
        rx: 389 + 15 * r,
        ry: 224 - 113 * r - 6 * hand,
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
      const sip = ease(0.55 + 0.78 * wave(a, 4.8, -1.68))
      patch({
        cup: 1,
        steam: 1,
        tilt: -0.045 + 0.025 * hand,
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
        tilt: -0.095 + 0.046 * hand,
        x: -9,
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
        tilt: -0.09 + 0.12 * v,
        lx: 229 + 14 * v,
        ly: 300 - 66 * v + 3.8 * b,
        rx: 313,
        ry: 387,
        wing: 0.2,
        fold: 0.45,
      })
    } else if (name === 'rub') {
      const q = wave(a, 0.61)
      patch({
        cushion: 1,
        y: 9,
        x: -13,
        tilt: -0.12 + 0.016 * q,
        left: 0,
        right: 0.47,
        gy: 3,
        gx: 1,
        smile: 0.05,
        blush: 0.8,
        mouth: 3,
        lx: 214 + 6.4 * q,
        ly: 217 + 3.8 * b + 4 * wave(a, 0.61, PI / 2),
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
        y: 21 + 14 * nod,
        tilt: -0.1 - 0.105 * nod,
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
        tilt: -0.86 + 0.032 * wave(t, 4.35),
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
        tilt: 0.034 * hand,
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
        lx: 236,
        ly: 392,
        rx: 305,
        ry: 393,
        x: -8,
        y: 10,
        tilt: -0.09,
        wing: 1.03,
      })
      if (name === 'open') {
        const v = ease((a - 0.15) / 0.91)
        patch({
          lid: v,
          tilt: -0.04 - 0.11 * v,
          y: 13 - 13 * v,
          mouth: 10 - 6 * v,
          smile: 0.2,
          lx: 184 - 25 * v,
          ly: 383 - 82 * v,
          rx: 302,
          ry: 393 - 10 * v,
          shine: 1 - v,
          dash: 0.6,
          wing: 1.33,
        })
      } else if (name === 'ready') {
        const v = 0.52 + 0.48 * wave(a, 1.34, -1.12)
        patch({
          tilt: 0.018 + 0.067 * v,
          x: 1,
          y: 1 - 12 * v,
          lx: 137 - 8 * v,
          ly: 282 - 42 * v,
          rx: 306,
          ry: 387 + 4 * hand,
          mouth: 11 + 7 * v,
          fist: 1,
          wing: 1.55,
          shine: 1,
          blush: 0.64,
          brow: 1,
          dash: 1,
          gy: 0,
          gx: gaze,
        })
      } else if (name === 'type') {
        const l = sin(tap),
          r = sin(tap + PI + 0.31 * sin(2.1 * t))
        patch({
          fingers: 1,
          lk: l,
          rk: r,
          lx: 250 + 6 * sin(a * 5),
          ly: 377 + 12 * l,
          rx: 321 + 9 * cos(a * 3.5),
          ry: 377 + 12 * r,
          tilt: -0.076 + 0.034 * wave(t, 1.9),
          breathe: 3 * wave(t, 2.25),
          y: 8 + 1.45 * wave(a, 0.32),
          brow: 0.74,
          gy: 5,
          gx: -5 + gaze,
          mouth: 4 + 1.7 * hand,
          shine: 0.5,
          fan: 1,
          wing: 1.43,
          dash: 0.62,
        })
      } else if (name === 'neck') {
        patch({
          tilt: 0.12 + 0.085 * wave(a, 1.7),
          x: 17,
          y: 9 + 3 * b,
          gx: 1,
          gy: 2,
          stress: 1,
          fold: 0.28,
          rx: 356 + 6 * wave(a, 1),
          ry: 268 + 13 * wave(a, 0.93),
          lx: 231,
          ly: 385 + 5 * sin(tap * 0.58),
          left: 0.77,
          right: 0.45,
          smile: 0.5,
          mouth: 3,
        })
      } else if (name === 'tired') {
        patch({
          tilt: -0.218 + 0.031 * b,
          x: -25,
          y: 35 + 5 * hand,
          lx: 178,
          ly: 281 + 5 * hand + 3.8 * b,
          rx: 301 + 5 * hand,
          ry: 384 + 8 * sin(tap * 0.44),
          rk: sin(tap * 0.44),
          fingers: 0.72,
          stress: 1,
          left: 0.54 + 0.09 * b,
          right: 0.51 + 0.09 * b,
          mouth: 5,
          smile: -0.4,
          fold: 0.62,
          wing: 0.32,
          breath: 0.58,
        })
      } else if (name === 'dizzy') {
        patch({
          x: 3 + 18 * wave(a, 2.09),
          y: 61 + 5 * hand,
          tilt: 0.19 * wave(a, 2.09, 1.2),
          lx: 219,
          ly: 385,
          rx: 364 + 7 * hand,
          ry: 427 + 9 * b,
          swirl: 1,
          smile: -0.52,
          stress: 1,
          mouth: 9 + 4 * hand,
          wing: 0.02,
          fold: 0.73,
        })
      } else if (name === 'flop') {
        sleep(0.93)
        patch({
          x: 48,
          y: 111,
          lean: 12,
          tilt: 0.47 + 0.026 * wave(t, 4.35),
          lx: 244,
          ly: 413,
          rx: 337,
          ry: 408,
          lid: 0.76,
          shake: 1,
          smile: 0,
          fold: 0.94,
        })
      }
    }
    const close = blink(t)
    s.left *= close
    s.right *= close
    s.y += s.breathe
    s.tilt += 0.012 * wave(t, 2.87)
    return s
  }
  class Animator {
    constructor(name = 'stand', clock = 0) {
      this.name = name
      this.born = clock
      this.from = null
      this.duration = 0
    }
    pose(t) {
      const time = max(0, t - this.born),
        s = targets(this.name, t, time)
      if (!this.from || time >= this.duration) return s
      const u = clamp(time / this.duration)
      const v = ease(u),
        arch = sin(PI * v),
        f = this.from
      // Feet settle first. Hands lead a change of task, head and hair settle last.
      for (const k in s) {
        let j =
          k === 'sit'
            ? ease(u * 1.16)
            : ['lx', 'ly', 'rx', 'ry', 'fist'].includes(k)
              ? ease(u * 1.14)
              : ['tilt', 'x', 'fold'].includes(k)
                ? ease((u - 0.045) / 0.955)
                : v
        if (['book', 'cup', 'cushion', 'laptop', 'side', 'hug'].includes(k))
          j = s[k] < f[k] ? ease(u * 1.68) : ease((u - 0.2) / 0.8)
        s[k] = mix(f[k] ?? 0, s[k], j)
      }
      const distance = (a, b) => min(1, hypot(f[a] - s[a], f[b] - s[b]) / 100)
      s.ly -= 18 * arch * distance('lx', 'ly')
      s.ry -= 18 * arch * distance('rx', 'ry')
      s.lx -= 8 * arch
      s.rx += 8 * arch
      s.y -= 5 * arch
      s.tilt += 0.026 * arch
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
    draw(canvas, t, pose) {
      if (pose) this.cue(pose, t)
      const r = this.pose(t)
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
      0.2 * s.tilt,
      0.93,
      1 - 0.51 * s.side - 0.51 * s.shake - 0.11 * s.hug - 0.18 * s.swirl - 0.09 * s.stress,
    )
    path(
      'M-81 -23 Q-104 62 -116 110 C-170 166 -124 206 -158 232 Q-141 236 -130 226 Q-131 265 -90 266 Q-111 256 -106 244 C-71 280 -24 260 -14 241 Q41 272 91 251 Q74 260 78 272 Q119 267 128 238 Q150 246 159 227 C121 209 170 157 114 108 Q101 86 89 -16Z',
      grad(0, 31, 0, 267, '#aaa3ce', '#f4efff', '#cac3ed', '#b5b5df', '#8077af'),
    )
    for (const side of [-1, 1]) {
      group(0, 0, side * (0.045 * wave(t, 3.4, side) + 0.015 * s.wing), side, 1)
      path(
        'M68 17 C122 48 89 91 136 124 C180 164 122 194 160 201 Q128 210 119 185 C105 201 124 241 144 227 Q125 265 92 237 C49 201 106 174 75 136 Q62 115 64 62Z',
        grad(72, 65, 153, 203, hair, '#dbd6f4', '#fffaff', side > 0 ? '#c7b4ec' : '#83d7d6'),
        edge,
        2.55,
      )
      fill('M83 69 Q105 115 130 136 Q159 162 128 186 Q146 155 114 139Z', '#ffffffbf')
      lineTo('M121 144 Q139 160 120 183 M85 191 Q81 216 104 227', shadow, 2)
      group(71, 51, side * (0.038 * wave(t, 2.34, -1.2) + 0.004 * f))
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
  // Optional eyelids are drawn over the portrait. The default path always presents
  // the original smile and gaze with no edits to the face, including during sleep.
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
  function head(s, t, hx, hy) {
    if (!portrait) return
    // One uniform scale, plus a rigid nod around the upper neck.
    const size = 0.353
    group(hx, hy + 1, s.tilt * 0.78, size)
    c.translate(-632, -330)
    c.clip(cutout)
    c.imageSmoothingEnabled = true
    c.imageSmoothingQuality = 'high'
    c.drawImage(portrait, 210, 0, 835, 700, 210, 0, 835, 700)
    if (window.Dragon.blink) {
      const squint = clamp(s.asleep * 1.15 + s.yawn + s.happy)
      const shut = max(1 - blink(t), squint)
      lidOverlay(false, max(shut, s.cushion))
      lidOverlay(true, shut)
    }
    end()
  }
  // Three hinged wing spars and a flexible membrane.
  function wing(s, t, sign, x, y) {
    const flap = wave(t, 2.55, sign * 0.12) + 0.14 * wave(t, 1.275, -1.3)
    const lift = 0.09 + (0.35 + 0.58 * s.wing) * flap + 0.44 * s.fan
    const fold = s.fold
    group(x + sign * 50, y + 28, 0.22 * sign * fold, sign, 1)
    const tx = 82 + 8 * lift - 14 * fold,
      ty = -58 - 41 * lift + 50 * fold
    const ax = 158 - 34 * fold,
      ay = 76 - 33 * lift + 25 * fold + 11 * wave(t, 2.55, -1)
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
  function tail(s, t) {
    const z = wave(t, 3.52),
      f = wave(t, 3.52, -1.2),
      w = wave(t, 3.52, -2.1)
    const speed = 1 - 0.54 * s.asleep
    const x0 = 253 + 28 * s.side,
      y0 = 344 + 50 * s.sit
    const x1 = 466 - 8 * s.side + 28 * z * speed,
      y1 = 331 + 34 * s.sit + 58 * f * speed
    const x2 = 457 + 37 * f * speed,
      y2 = 454 - 37 * z * speed
    const x3 = 363 + 41 * w * speed - 41 * s.side,
      y3 = 451 + 37 * f * speed
    const L = [],
      R = [],
      pts = []
    for (let i = 0; i <= 32; i++) {
      const u = i / 32,
        v = 1 - u
      const x = v ** 3 * x0 + 3 * v * v * u * x1 + 3 * v * u * u * x2 + u ** 3 * x3
      const y = v ** 3 * y0 + 3 * v * v * u * y1 + 3 * v * u * u * y2 + u ** 3 * y3
      const angle = Math.atan2(
        v * v * (y1 - y0) + 2 * v * u * (y2 - y1) + u * u * (y3 - y2),
        v * v * (x1 - x0) + 2 * v * u * (x2 - x1) + u * u * (x3 - x2),
      )
      const r = 27 * (1 - u ** 1.75) + 1,
        dx = -sin(angle) * r,
        dy = cos(angle) * r
      L.push([x + dx, y + dy])
      R.push([x - dx, y - dy])
      pts.push([x, y, angle, r])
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
        dy = 463 - sl * (13 - sign * 15) - k * 2 + 1.7 * k * wave(t, 2.67, sign)
      const p = new Path2D()
      p.moveTo(cx + sign * 21, cy + 71)
      p.quadraticCurveTo(cx + sign * (19 + k * 57), cy + 111 - 36 * k, x, dy - 6)
      lineTo(p, line, 40)
      lineTo(p, grad(0, 390, 0, 456, shadow, hair), 35)
      boot(x, dy, sign * (0.035 + k * 0.43) + sl * 0.76)
    }
  }
  function outfit(s, t, cx, cy) {
    group(cx, cy, -0.045 * s.side)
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
      const p = typing * beat
      oval(0, 0, 19, 11.8, '#ffe5d5', line, 2.1)
      for (let j = 0; j < 3; j++) {
        const dy = 7 + 3 * sin(1.5 * j + 2 * p)
        oval((j - 1) * 9, dy, 5.4, 8.2, skin, '#ba7478', 1.55, (j - 1) * 0.09)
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

  function laptop(s, t) {
    group(241, 416 + (1 - s.laptop) * 42, 0, 0.58 + 0.42 * s.laptop)
    path(
      'M-93 -30 L59 -36 L120 -3 Q124 7 116 11 L-37 20L-101 3Z',
      grad(-15, -34, 8, 20, '#9996c3', '#484568', '#aaa8de'),
      line,
      2.9,
    )
    path('M-88 -35L58 -39L119 -8L-34 3Z', '#3d3c64', line, 2)
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 10; i++) {
        const k = j * 10 + i,
          u = -70 + i * 13.5 + j * 11,
          v = -32 + j * 7.4 - i * 0.69
        group(u, v, -0.045, 1, 1)
        fill(
          'M0 0H11L17 4H6Z',
          s.fingers > 0.25 && ((k === 17 && s.rk > 0.33) || (k === 12 && s.lk > 0.28)) ? '#59efdc' : '#8f8fb4',
        )
        end()
      }
    }
    lineTo('M73 7L101 5', '#98fbe1', 2)
    end()
  }
  function lid(s, t) {
    group(241, 416 + (1 - s.laptop) * 42, 0, 0.58 + 0.42 * s.laptop)
    const v = clamp(s.lid),
      k = sin((v * PI) / 2)
    const h = 39 + 67 * k,
      a = 39 - 63 * k,
      z = 77 - 107 * k
    const p = `M-103 9 L${-105 + a} ${8 - h} Q${-108 + a} ${2 - h} ${-98 + a} ${2 - h} L${18 + a + z} ${7 - h} Q${24 + a + z} ${7 - h} ${26 + a + z} ${14 - h} L${26 + z} 14Z`
    path(p, grad(-22, 7 - h, -76, 6, '#6d639e', '#4c4774', '#35355b'), line, 3.1)
    lineTo(`M${-100 + a} ${7 - h} L${20 + a + z} ${12 - h}`, '#aba3d5', 1.75)
    group(-38 + a * 0.5 + z * 0.44, 9 - h * 0.49, 0.045, 1, 0.24 + 0.76 * k)
    lineTo('M-10 -8L2 0L-8 9M4 9H15', '#75ffd3', 4)
    end()
    end()
  }
  function cup(s, t) {
    const x = (s.lx + s.rx) * 0.5,
      y = s.ly - 7
    group(x, y, -0.07 * sin(2.18 * t), 0.57 + 0.43 * s.cup)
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
      let f = (t / 4.35 + 0.51) % 1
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
    const cx = 256 + s.lean + 0.32 * s.x,
      cy = 232 + 35 * s.sit + 0.5 * s.breathe + 0.28 * s.y
    const hx = 256 + s.x,
      hy = 149 + 29 * s.sit + s.y + 15 * s.side + 12 * s.shake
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
      group(251, 360 + (1 - s.cushion) * 28, 0.1 * wave(t, 3.4))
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
      group(cx, 384 + 4 * wave(t, 4.35), -0.09 + 0.035 * wave(t, 4))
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
    const left = [s.lx, s.ly],
      right = [s.rx, s.ry]
    const arms = (lower) => {
      sleeve(-1, s, cx - 45, cy + 13, ...left, lower)
      sleeve(1, s, cx + 45, cy + 13, ...right, lower)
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
    effects(s, t, hx, hy)
  }
  return { Animator, names, targets, draw, load, blink: false }
})()
