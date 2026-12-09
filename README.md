# dsh-bluetooth-battery

**中文** · [English](README.en.md)

**在 DeepSeek Harness 窗口最底部显示 Mac 已连接蓝牙设备的电量。** 鼠标、键盘、耳机、遥控器各占一枚图标加百分比，电量低时数字变色，悬停能看到设备名称和左右耳、充电盒的分项电量。macOS 没有给出电量的设备直接显示「—」，不猜。

![DSH 窗口底栏右侧的蓝牙电量](docs/battery-bar.png)

*截图是本机同时连着的一只鼠标、一副骨传导耳机和一个蓝牙遥控器；最后的「—」表示 macOS 没有提供该遥控器的电量。*

## 它做什么

底栏右下角常驻一行设备电量，随其他会话状态一起显示：

- **每 30 秒刷新一次**，窗口从后台回到前台时立即再刷一次，切走标签页时暂停请求。
- **按设备类型选图标**：鼠标、键盘、耳机、遥控器各有自己的线性图标，识别不出类型的走通用蓝牙图标。
- **分项电量**：TWS 耳机（或充电盒会单独上报的设备）分别显示左耳、右耳、充电盒。
- **低电量提醒**：百分比不高于 20% 时该数字转为警告色。
- **不联网、不落盘**：数据只来自本机 `system_profiler` 的蓝牙报告，插件不写任何文件，也不做任何外部请求。

## 安装

### 从插件市场

被 dsh-market 收录后，在 DSH 里 *插件 → 插件市场* 找到 Bluetooth Battery 直接安装。

### 从 GitHub Release

```sh
dsh plugin --profile desktop add https://github.com/16bh/dsh-bluetooth-battery/releases/latest/download/dsh-bluetooth-battery.tgz
```

### 本地开发

```sh
git clone https://github.com/16bh/dsh-bluetooth-battery.git
cd dsh-bluetooth-battery
dsh plugin --profile desktop add "link:$PWD"
```

装完重启 DeepSeek Harness。改 `client.js` 刷新页面即可生效，改 `index.js` 需要重启。

## 要求

- macOS；其他平台上底栏不显示任何内容。
- DeepSeek Harness `0.2.2-rc.5` 或更新。

## 实现

- 界面挂在 `shell.bottom` 插槽，只用宿主 `--dsw-*` 主题令牌，浅色与深色外观自动跟随。
- 后端 `index.js` 注册 `GET /dsh-bluetooth-battery/api/devices`，只允许本机会话所有者访问，并发请求合并成一次 `system_profiler` 调用（8 秒超时）。
- 电量字段依次取 `device_batteryLevelMain` / `Left` / `Right` / `Case`，非 0–100 的整数一律当作「未提供」。

## License

MIT
