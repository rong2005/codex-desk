/* Color roles are shared by the editor, preview and the pet dashboard.
   Each scheme pairs two purpose-built surfaces with day and night accents. */
'use strict'
window.DeskTheme = (() => {
  const schemes = {
    gold: {
      zh: '曜石金',
      en: 'Graphite Gold',
      light: ['#F5F3EE', '#FFFEFB', '#211D17', '#855A21', '#B08547'],
      dark: ['#141310', '#211F1B', '#F4EFE6', '#D9B57C', '#BF9452'],
    },
    silver: {
      zh: '钛银灰',
      en: 'Titanium',
      light: ['#F1F2F2', '#FFFFFF', '#212324', '#484E51', '#687073'],
      dark: ['#121314', '#202123', '#F2F3F3', '#C0C5C8', '#A6ABAE'],
    },
    walnut: {
      zh: '胡桃木',
      en: 'Walnut',
      light: ['#F1EBE4', '#FFFDF9', '#2F221B', '#764A32', '#936342'],
      dark: ['#191411', '#271F1B', '#F7EDE4', '#CFA485', '#B68B6C'],
    },
    clay: {
      zh: '赤陶橙',
      en: 'Terracotta',
      light: ['#F8F1EB', '#FFFDFA', '#32211B', '#9B3F1C', '#B55B33'],
      dark: ['#181310', '#281F19', '#F9EFE6', '#E69C72', '#CF825B'],
    },
    garnet: {
      zh: '石榴红',
      en: 'Garnet',
      light: ['#F8F1EF', '#FFFCFB', '#311B1B', '#973335', '#B54A48'],
      dark: ['#1A1112', '#291B1D', '#F8EDEE', '#E78D8B', '#CA6765'],
    },
    rose: {
      zh: '雾玫瑰',
      en: 'Dusty Rose',
      light: ['#F8F1F2', '#FFFCFC', '#39262B', '#8C485A', '#A86477'],
      dark: ['#181315', '#271F22', '#F7EDEF', '#DFA5B3', '#BD8493'],
    },
  }
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  const validHex = (x) => typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x)
  const hex = (v) =>
    '#' +
    v
      .map((x) => Math.round(x).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  const mix = (a, b, n) => hex(rgb(a).map((x, i) => x + (rgb(b)[i] - x) * n))
  function light(h) {
    const [r, g, b] = rgb(h).map((v) => {
      v /= 255
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    })
    return r * 0.2126 + g * 0.7152 + b * 0.0722
  }
  function ratio(a, b) {
    const x = light(a),
      y = light(b)
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
  }
  function readable(fg, bgs, dark, min = 4.65) {
    const end = dark ? '#FFFFFF' : '#000000'
    for (let i = 0; i <= 40; i++) {
      const candidate = mix(fg, end, i / 40)
      if (bgs.every((bg) => ratio(candidate, bg) >= min)) return candidate
    }
    return end
  }
  const boot = JSON.parse('@@appearance-boot@@')
  let detected = boot.windowsMode
  const system = () => (['light', 'dark'].includes(detected) ? detected : media.matches ? 'dark' : 'light')
  const resolve = (d) => (['light', 'dark'].includes(d.theme) ? d.theme : system())
  function tokens(key, mode, custom) {
    const night = mode === 'dark',
      manual = key === 'custom' && validHex(custom)
    let [canvas, paper, ink, accent, button] = (schemes[key] || schemes.gold)[mode]
    if (manual) {
      const hexColor = custom.toUpperCase()
      canvas = mix(night ? '#111111' : '#F4F4F4', hexColor, night ? 0.046 : 0.065)
      paper = mix(night ? '#202020' : '#FFFFFF', hexColor, night ? 0.042 : 0.018)
      ink = night ? '#F7F6F4' : '#242322'
      accent = hexColor
      button = hexColor
    }
    const tint = mix(paper, accent, night ? 0.15 : 0.1),
      wash = mix(paper, accent, night ? 0.066 : 0.042)
    const side = night ? mix(paper, canvas, 0.55) : paper
    const surfaces = [paper, side, canvas, tint, wash]
    accent = readable(accent, surfaces, night)
    button = readable(button, [paper, canvas], night, night ? 4.75 : 4.8)
    const buttonText = night ? '#161310' : '#FFFFFF'
    button = readable(button, [buttonText], night, 4.7)
    const interaction = night ? '#FFFFFF' : '#000000'
    const warnBase = night ? '#E4B57F' : '#814708',
      errorBase = night ? '#F5A799' : '#A72D27'
    const warning = mix(paper, warnBase, 0.1),
      bad = mix(paper, errorBase, 0.11)
    const okbg = mix(paper, accent, 0.087)
    const result = {
      paper,
      canvas,
      side,
      ink,
      tint,
      wash,
      accent,
      button,
      'on-button': buttonText,
      'button-hover': mix(button, interaction, 0.12),
      hover: mix(accent, interaction, 0.18),
      hint: readable(mix(ink, paper, night ? 0.26 : 0.25), surfaces, night),
      soft: readable(mix(ink, paper, night ? 0.36 : 0.34), surfaces, night),
      line: mix(paper, ink, night ? 0.18 : 0.155),
      hair: mix(paper, ink, night ? 0.12 : 0.1),
      blueborder: mix(paper, accent, night ? 0.35 : 0.26),
      track: mix(paper, ink, night ? 0.23 : 0.14),
      good: readable(accent, [paper, okbg, side], night),
      okbg,
      warn: readable(warnBase, [paper, warning], night),
      gold: warning,
      red: readable(errorBase, [paper, bad], night),
      bad,
      'off-switch': mix(paper, ink, night ? 0.34 : 0.49),
      knob: night ? '#24211D' : '#FFFFFF',
      'toast-bg': night ? '#EDEAE5' : '#262422',
      'toast-text': night ? '#191815' : '#FFFFFF',
      'toast-icon': night ? readable(accent, ['#EDEAE5'], false) : readable(accent, ['#262422'], true),
      shade: night ? 'none' : '0 2px 4px #24160608',
      'accent-shadow': accent + '2A',
      'accent-halo': accent + '56',
      scrim: night ? '#00000080' : '#14131052',
      'bar-end': mix(button, accent, 0.38),
      'label-accent': readable(accent, [tint], night),
    }
    return result
  }
  let key = ''
  function render(d, win = undefined) {
    if (win !== undefined) detected = win
    const mode = resolve(d),
      palette =
        d.palette === 'custom' && validHex(d.customColor)
          ? 'custom'
          : Object.hasOwn(schemes, d.palette)
            ? d.palette
            : 'gold'
    const next = [mode, palette, d.customColor].join('/')
    if (next !== key) {
      key = next
      const root = document.documentElement
      root.dataset.mode = mode
      root.dataset.palette = palette
      root.classList.toggle('night', mode === 'dark')
      root.style.colorScheme = mode
      const colors = tokens(palette, mode, d.customColor)
      for (const [name, value] of Object.entries(colors)) root.style.setProperty('--' + name, value)
    }
    return mode
  }
  render(boot)
  return { schemes, system, validHex, media, resolve, tokens, render, ratio, boot }
})()
