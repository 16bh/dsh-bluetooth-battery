window.__ModuleLoader__.load({
  id: 'dsh-bluetooth-battery',
  factory(require) {
    const { createElement: h, useEffect, useState } = require('react')
    const route = '/dsh-bluetooth-battery/api/devices'
    const refreshInterval = 30_000
    const icons = {
      mouse: 'M12 10V6m-6 4h12m-6-7a6 6 0 0 0-6 6v6a6 6 0 0 0 12 0V9a6 6 0 0 0-6-6Z',
      keyboard: 'M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Zm2 4h.01m4 0h.01m4 0h.01m4 0h.01M6 14h.01M10 14h4m4 0h.01',
      headphones: 'M3 14v-3a9 9 0 0 1 18 0v3M3 14a2 2 0 0 1 2-2h2v7H5a2 2 0 0 1-2-2v-3Zm18 0a2 2 0 0 0-2-2h-2v7h2a2 2 0 0 0 2-2v-3Z',
      remote: 'M9 2h6a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm3 4v.01m-2 5h4m-2-2v4m-2 4h.01m4 0h.01',
      bluetooth: 'm7 7 10 10-5 5V2l5 5L7 17',
    }

    function Icon({ type }) {
      return h('svg', {
        width: 14, height: 14, viewBox: '0 0 24 24',
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.7,
        strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
      }, h('path', { d: icons[type] ?? icons.bluetooth }))
    }

    function Device({ device }) {
      const { name, type, battery } = device
      const parts = [
        { name: '左耳', short: '左', percent: battery.left },
        { name: '右耳', short: '右', percent: battery.right },
        { name: '充电盒', short: '盒', percent: battery.case },
      ].filter(part => part.percent !== null)
      if (battery.main !== null && !parts.some(part => part.short !== '盒')) {
        parts.unshift({ name: '电量', short: '', percent: battery.main })
      }
      const description = parts.length
        ? parts.map(part => part.name + ' ' + part.percent + '%').join('，')
        : 'macOS 未提供电量'
      const label = name + ' · ' + description
      return h('span', { className: 'dsh-btb-device', title: label, role: 'img', 'aria-label': label },
        h(Icon, { type }),
        parts.length
          ? parts.map(({ short, percent }) => h('span', {
              key: short,
              className: percent <= 20 ? 'dsh-btb-low' : undefined,
              'aria-hidden': true,
            }, short + percent + '%'))
          : h('span', { 'aria-hidden': true }, '—'),
      )
    }

    function BluetoothBattery() {
      const [devices, setDevices] = useState([])

      useEffect(() => {
        const controller = new AbortController()
        let refreshing = false

        async function refresh() {
          if (document.hidden || refreshing) return
          refreshing = true
          try {
            const response = await fetch(new URL(route, document.baseURI), {
              headers: { 'x-dsh-bluetooth-battery': '1' },
              signal: controller.signal,
            })
            if (!response.ok) throw new Error('Bluetooth battery request failed')
            const { devices } = await response.json()
            if (!controller.signal.aborted) setDevices(devices)
          } catch {
            if (!controller.signal.aborted) setDevices([])
          } finally {
            refreshing = false
          }
        }

        refresh()
        const timer = window.setInterval(refresh, refreshInterval)
        document.addEventListener('visibilitychange', refresh)
        return () => {
          controller.abort()
          window.clearInterval(timer)
          document.removeEventListener('visibilitychange', refresh)
        }
      }, [])

      if (!devices.length) return null
      return h('div', { className: 'dsh-btb-bar', role: 'group', 'aria-label': '蓝牙电量' },
        devices.map((device, index) => h(Device, { key: device.name + index, device })),
      )
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        const style = document.createElement('style')
        style.textContent = [
          '.dsh-btb-bar {',
          '  display: flex; gap: 14px; justify-content: flex-end; align-items: center; flex-wrap: wrap;',
          '  padding: 3px 12px; min-height: 24px; box-sizing: border-box;',
          '  border-top: 1px solid var(--dsw-alias-border-l2);',
          '  background: var(--dsw-alias-fill-l1); color: var(--dsw-alias-label-secondary);',
          '  font-size: 11px; line-height: 16px; font-variant-numeric: tabular-nums;',
          '}',
          '.dsh-btb-device { display: inline-flex; gap: 4px; align-items: center; white-space: nowrap; }',
          '.dsh-btb-low { color: var(--dsw-alias-state-warn-label); }',
        ].join('\n')
        ctx.effect(() => {
          document.head.append(style)
          return () => style.remove()
        })
        ctx.slots.inject('shell.bottom', () => ctx.slots.register({ name: 'shell.bottom' }, BluetoothBattery))
      },
    }
  },
})
