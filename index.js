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

export function connectedDevices(report) {
  return report.SPBluetoothDataType.flatMap(controller =>
    (controller.device_connected ?? []).flatMap(entry =>
      Object.entries(entry).map(([name, details]) => ({
        name,
        type: deviceType(name, details),
        battery: {
          main: batteryPercent(details.device_batteryLevelMain) ?? batteryPercent(details.device_batteryLevel),
          left: batteryPercent(details.device_batteryLevelLeft),
          right: batteryPercent(details.device_batteryLevelRight),
          case: batteryPercent(details.device_batteryLevelCase),
        },
      })),
    ),
  )
}

async function readDevices() {
  const { stdout } = await exec('/usr/sbin/system_profiler', ['-json', '-detailLevel', 'full', 'SPBluetoothDataType'], {
    timeout: 8_000,
    maxBuffer: 1024 * 1024,
  })
  return connectedDevices(JSON.parse(stdout))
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
