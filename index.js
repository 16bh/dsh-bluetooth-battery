import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

export const name = 'dsh-bluetooth-battery'
export const inject = ['webServer', 'connection']

const exec = promisify(execFile)
const route = '/dsh-bluetooth-battery/api/devices'

function batteryPercent(value) {
  if (typeof value === 'string' && /^\d{1,3}%?$/.test(value.trim())) {
    value = Number.parseInt(value, 10)
  }
  return Number.isInteger(value) && value >= 0 && value <= 100 ? value : null
}

function deviceType(name, details) {
  const label = name + ' ' + (details.device_minorType ?? '')
  if (/remote|遥控器|遙控器/i.test(label)) return 'remote'
  if (/headset|headphones?|earbuds?|airpods|耳机|耳機/i.test(label)) return 'headphones'
  if (/keyboard|键盘|鍵盤/i.test(label)) return 'keyboard'
  if (/mouse|trackpad|鼠标|滑鼠|触控板|觸控板/i.test(label)) return 'mouse'
  return 'bluetooth'
}

function accessoryBatteryPercent(entry, devices, sources) {
  const [name, details] = entry
  if (devices.some(other => other !== entry && other[0] === name)) return null

  const matches = sources.filter(source =>
    source.Name === name &&
    ['Bluetooth', 'Bluetooth LE'].includes(source['Transport Type']) &&
    source['Is Present'] !== false &&
    (source['Part Identifier'] == null || source['Part Identifier'] === 'Single') &&
    (details.device_vendorID == null || source['Vendor ID'] == null ||
      Number(details.device_vendorID) === source['Vendor ID']) &&
    (details.device_productID == null || source['Product ID'] == null ||
      Number(details.device_productID) === source['Product ID']),
  )
  if (matches.length !== 1) return null

  const { 'Current Capacity': current, 'Max Capacity': max } = matches[0]
  if (!Number.isInteger(current) || !Number.isInteger(max) || max <= 0 || current < 0 || current > max) {
    return null
  }
  return Math.floor(current * 100 / max)
}

export function connectedDevices(report, sources = []) {
  const entries = report.SPBluetoothDataType.flatMap(controller =>
    (controller.device_connected ?? []).flatMap(entry => Object.entries(entry)),
  )

  return entries.map(entry => {
    const [name, details] = entry
    const battery = {
      main: batteryPercent(details.device_batteryLevelMain) ?? batteryPercent(details.device_batteryLevel),
      left: batteryPercent(details.device_batteryLevelLeft),
      right: batteryPercent(details.device_batteryLevelRight),
      case: batteryPercent(details.device_batteryLevelCase),
    }
    if (sources.length && Object.values(battery).every(level => level === null)) {
      battery.main = accessoryBatteryPercent(entry, entries, sources)
    }
    return { name, type: deviceType(name, details), battery }
  })
}

async function accessoryPowerSources() {
  const options = { timeout: 2_000, maxBuffer: 1024 * 1024 }
  const { stdout } = await exec('/usr/bin/pmset', ['-g', 'accps', '-xml'], options)
  // pmset emits one XML plist per accessory. Wrap their values in one plist for plutil.
  const entries = Array.from(stdout.matchAll(/<plist\b[^>]*>([\s\S]*?)<\/plist>/g), match => match[1])
  if (!entries.length) return []

  const conversion = exec('/usr/bin/plutil', ['-convert', 'json', '-o', '-', '--', '-'], options)
  conversion.child.stdin.on('error', () => {}) // A failed converter is handled by the rejected promise.
  conversion.child.stdin.end('<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><array>' +
    entries.join('') + '</array></plist>')
  return JSON.parse((await conversion).stdout)
}

async function readDevices() {
  const { stdout } = await exec('/usr/sbin/system_profiler', ['-json', '-detailLevel', 'full', 'SPBluetoothDataType'], {
    timeout: 8_000,
    maxBuffer: 1024 * 1024,
  })
  const report = JSON.parse(stdout)
  const devices = connectedDevices(report)
  if (devices.every(device => Object.values(device.battery).some(level => level !== null))) return devices

  const sources = await accessoryPowerSources().catch(() => [])
  return sources.length ? connectedDevices(report, sources) : devices
}

function send(res, status, data) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  res.end(JSON.stringify(data))
}

export function apply(ctx) {
  let pending
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: route,
    async handler(req, res) {
      if (ctx.connection.admit(req).peer?.principal.kind !== 'owner' || req.headers['x-dsh-bluetooth-battery'] !== '1') {
        return send(res, 403, { error: 'forbidden' })
      }
      if (req.method !== 'GET') {
        res.setHeader('allow', 'GET')
        return send(res, 405, { error: 'method-not-allowed' })
      }
      if (process.platform !== 'darwin') return send(res, 200, { devices: [] })

      try {
        pending ??= readDevices().finally(() => { pending = null })
        const devices = await pending
        if (!res.destroyed) send(res, 200, { devices })
      } catch {
        if (!res.destroyed) send(res, 503, { error: 'bluetooth-battery-unavailable' })
      }
    },
  }), 'bluetooth battery: device list')
}
