'use strict'
const Appearance = (() => {
  const engine = window.DeskTheme
  const modes = ['system', 'light', 'dark']
  const modeName = (m) =>
    ({ system: T('跟随系统', 'System'), light: T('浅色', 'Light'), dark: T('深色', 'Dark') })[m]
  const paletteName = (k) =>
    k === 'custom' ? T('自选色', 'Custom') : engine.schemes[k]?.[ENGLISH() ? 'en' : 'zh']
  let draft = null,
    lastCaption = '',
    watching = false,
    reading = false,
    again = false,
    saving = false
  function button() {
    const d = draft || prefs
    const name = T('外观', 'Appearance')
    const title = [name, modeName(d.theme), paletteName(d.palette)].join(' · ')
    return `<button class="appearanceBtn" data-act="theme" aria-haspopup="dialog" ${tip(title)}><i class="paintDrop"></i><span>${name}</span>${I('down', 13)}</button>`
  }
  function render(win) {
    const d = draft || prefs
    const resolved = engine.render(d, win)
    if (lastCaption !== resolved && window.pywebview?.api?.dispatch) {
      lastCaption = resolved
      call('titleTheme', { dark: resolved === 'dark' }).catch(() => {
        lastCaption = ''
      })
    }
    if (draft && $('osState')) paint(resolved)
  }
  async function readSystem() {
    if (reading) {
      again = true
      return
    }
    reading = true
    try {
      render(await call('windowsTheme'))
    } catch {
      render(null)
    } finally {
      reading = false
      if (again) {
        again = false
        readSystem()
      }
    }
  }
  function watch() {
    if (watching) return
    watching = true
    engine.media.addEventListener('change', readSystem)
    window.addEventListener('focus', readSystem)
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) readSystem()
    })
    // Windows can use a different mode for apps than for the taskbar.
    setInterval(() => {
      if (!document.hidden && (draft || prefs.theme === 'system')) readSystem()
    }, 2000)
    readSystem()
  }
  function modeTile(m) {
    const icon = { system: 'pc', light: 'sun', dark: 'moon2' }[m]
    return `<button type="button" class="modeTile" data-ui-mode="${m}" aria-pressed="false">
      ${I(icon, 18)}<span>${modeName(m)}</span></button>`
  }
  function card([id, scheme]) {
    return `<button type="button" class="scheme" data-palette-key="${id}" aria-pressed="false">
   <span class="miniView" aria-hidden="true"><span class="miniSide"><b></b><i></i><i></i></span><span class="miniPane"><b></b><span class="miniTrack"></span><i></i></span></span>
   <span class="schemeCaption"><em></em>${paletteName(id)}<span class="chosenMark">${I('ok', 16)}</span></span></button>`
  }
  function paint(mode) {
    const color = draft.customColor
    $('osState').textContent =
      T('Windows 当前为', 'Windows is using ') + modeName(engine.system()) + T('模式', ' mode')
    $('appearanceState').textContent = modeName(mode) + ' · ' + paletteName(draft.palette)
    for (const el of dlg.querySelectorAll('[data-ui-mode]'))
      el.setAttribute('aria-pressed', String(draft.theme === el.dataset.uiMode))
    for (const el of dlg.querySelectorAll('[data-palette-key]')) {
      const k = el.dataset.paletteKey,
        p = engine.tokens(k, mode, color)
      el.setAttribute('aria-pressed', String(draft.palette === k))
      for (const prop of ['button', 'paper', 'canvas', 'tint', 'hint', 'track', 'line', 'ink'])
        el.style.setProperty('--demo-' + prop, p[prop])
    }
    $('customChoice').setAttribute('aria-pressed', String(draft.palette === 'custom'))
    $('customBox').classList.toggle('picked', draft.palette === 'custom')
    $('customPicker').value = color
    if (document.activeElement !== $('customHex') && $('customHex').getAttribute('aria-invalid') !== 'true')
      $('customHex').value = color
    const actual = engine.tokens('custom', mode, color).button
    $('customDot').style.background = actual
    $('customInfo').textContent = T(
      '按钮会自动调整明暗，保证文字清晰。',
      'Button contrast adapts to keep labels readable.',
    )
    $('customDot').title = T('按钮实际颜色 ', 'Button color ') + actual
  }
  function invalid(bad) {
    $('customHex').setAttribute('aria-invalid', String(bad))
    $('applyAppearance').disabled = bad || saving
    $('invalidColor').hidden = !bad
  }
  function choose(k, value) {
    if (!draft || saving) return
    if (k === 'customColor') draft.palette = 'custom'
    draft[k] = value
    if (k === 'palette' && value !== 'custom') $('customHex').value = draft.customColor
    invalid(false)
    render()
  }
  function revert() {
    if (!draft) return
    draft = null
    dlg.classList.remove('appearanceDialog')
    render()
  }
  async function save() {
    if (!draft || saving || $('applyAppearance').disabled) return
    saving = true
    op = true
    $('applyAppearance').disabled = true
    const next = { ...prefs, ...draft }
    try {
      const stored = await call('display', { ...next, seq: ++serial })
      prefs = stored
      close()
      scaleUI()
      header()
      toast(T('外观已保存', 'Appearance saved'))
    } catch (e) {
      revert()
      failed(e)
    } finally {
      saving = false
      op = false
    }
  }
  function open() {
    if (draft) return
    draft = { theme: prefs.theme, palette: prefs.palette, customColor: prefs.customColor }
    dlg.classList.add('appearanceDialog')
    const picker = T('选取颜色', 'Choose a color')
    modal(
      'appearance',
      T('外观与配色', 'Appearance'),
      `<div class="appearanceLabel"><b>${T('明暗模式', 'Mode')}</b><small id="osState"></small></div>
    <div class="modeStrip" role="group" aria-label="${T('明暗模式', 'Mode')}">${modes.map(modeTile).join('')}</div>
    <div class="appearanceLabel"><b>${T('界面配色', 'Color palette')}</b><small id="appearanceState" aria-live="polite"></small></div>
    <div class="schemeGrid" role="group" aria-label="${T('界面配色', 'Colors')}">${Object.entries(engine.schemes).map(card).join('')}</div>
    <div id="customBox">
      <button type="button" id="customChoice" aria-pressed="false"><em id="customDot"></em>${T('自选颜色', 'Custom color')}</button>
      <div class="pickPair">
        <input id="customPicker" type="color" aria-label="${picker}" title="${picker}">
        <input id="customHex" spellcheck="false" maxlength="7" autocomplete="off" aria-label="${T('十六进制色值', 'Hex color')}" placeholder="#AC7745">
      </div>
    </div>
    <small id="invalidColor" role="alert" hidden>${T('请输入六位十六进制色值，例如 #97664A。', 'Enter six hex digits, for example #97664A.')}</small>
    <div class="appearanceNote"><span>${T('点击预览，应用后主界面和桌宠看板一起更新。', 'Preview here. Apply to update the editor and pet dashboard.')}</span> <span id="customInfo"></span></div>`,
      `<button type="button" class="reset appearanceDefault" id="appearanceDefault">${I('reset', 15)}${T('恢复默认', 'Reset')}</button>` +
        btn('close', T('取消', 'Cancel'), '', 'btn', 'id="appearanceCancel"') +
        `<button class="primary" id="applyAppearance" type="button">${I('check', 17)}${T('应用外观', 'Apply')}</button>`,
    )
    for (const b of dlg.querySelectorAll('[data-ui-mode]'))
      b.onclick = () => {
        if (saving) return
        draft.theme = b.dataset.uiMode
        render()
      }
    for (const b of dlg.querySelectorAll('[data-palette-key]'))
      b.onclick = () => choose('palette', b.dataset.paletteKey)
    $('customChoice').onclick = () => {
      if (saving) return
      $('customHex').value = draft.customColor
      choose('palette', 'custom')
    }
    $('customPicker').oninput = (e) => {
      if (saving) return
      $('customHex').value = e.target.value.toUpperCase()
      choose('customColor', e.target.value.toUpperCase())
    }
    $('customHex').oninput = (e) => {
      const raw = e.target.value.trim().replace(/^#/, '')
      if (!engine.validHex('#' + raw)) {
        invalid(true)
        return
      }
      choose('customColor', '#' + raw.toUpperCase())
    }
    $('customHex').onblur = (e) => {
      if (draft && e.target.getAttribute('aria-invalid') !== 'true') e.target.value = draft.customColor
    }
    $('customHex').onkeydown = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault()
        save()
      }
    }
    $('appearanceDefault').onclick = () => {
      if (saving) return
      draft = { theme: 'system', palette: 'gold', customColor: '#AC7745' }
      $('customHex').value = draft.customColor
      invalid(false)
      render()
    }
    $('applyAppearance').onclick = save
    render()
    readSystem()
  }
  return { button, render, watch, open, revert, readSystem }
})()
