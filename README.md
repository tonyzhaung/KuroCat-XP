# KuroCat XP

KuroCat XP 是 [KuroCat v5.1.9](https://github.com/qianyiai/KuroCat/tree/v5.1.9) 的社区分支，在 Windows 桌宠上加入本地经验、等级和进度条。

## Windows x64 试用

1. 在本仓库的 **Releases** 下载 `KuroCat-XP-v0.1.0-windows-x64.zip`。
2. 完整解压后，运行其中的 `KuroCatXP.exe`。经验条位于小猫头顶。升级已有的 XP 测试版时，先退出正在运行的 XP。
3. 使用同名 `.sha256` 文件核对 ZIP 的 SHA-256。可在 PowerShell 运行 `Get-FileHash -Algorithm SHA256 -LiteralPath .\KuroCat-XP-v0.1.0-windows-x64.zip`。

测试包面向 Windows 10/11 x64，需要 Microsoft Edge WebView2 Runtime。首版在 Windows 11 x64 上完成运行验证。测试包的代码签名状态为未签名，详见 [签名说明](CODE_SIGNING_POLICY.md)。

## 经验规则

| 来源 | 计分 |
| --- | --- |
| 有效使用时长 | 最近 15 秒有有效键鼠活动，且小猫清醒时，每秒 +0.2 XP |
| 键盘 | 每次有效按下 +0.1 XP，系统自动重复按键跳过 |
| 鼠标移动 | 移动达到 16 像素时计入，每秒最多 +0.1 XP |
| 升级 | 每 50 XP 升一级 |

小猫打盹或睡觉时暂停时长计分。进入密码保护、显示器休眠或暂停监听时暂停计分。经验功能仅保存累计使用毫秒数、按键次数和鼠标奖励次数。重开后从 `%APPDATA%\kuro-cat-xp\experience.json` 读取进度。

## 从源码构建

使用 Node.js 24、Rust MSVC 工具链、Visual Studio C++ Build Tools 和 WebView2，并在 PowerShell 7 中执行以下命令。依赖版本由仓库的锁文件固定。 [Tauri Windows 构建环境](https://v2.tauri.app/start/prerequisites/#windows)

```powershell
npm ci
npm test
npm run tauri:build -- --no-bundle --target x86_64-pc-windows-msvc -- --locked
.\scripts\package-windows.ps1 -Executable .\src-tauri\target\x86_64-pc-windows-msvc\release\KuroCatXP.exe
```

打包脚本在 `release-output` 生成 Windows ZIP 和 SHA-256 文件。仓库的 **Windows test package** 工作流也可从 Actions 手动运行。首版发布标签为 `xp-v0.1.0`，发布说明见 [CHANGELOG](CHANGELOG.md)。

## 署名和协议

KuroCat 由 [@qianyiai](https://github.com/qianyiai) 与 KuroCat Contributors 维护。本分支保留上游 Git 历史、版权声明和 [MIT 许可证](LICENSE)。完整项目说明见 [上游 README](https://github.com/qianyiai/KuroCat/blob/v5.1.9/README.md)。

大肥鱼运行时素材来自 [PC2005-cloud/dsh-pet](https://github.com/PC2005-cloud/dsh-pet) 和 [QCYTSN/dsh-dafeiyu](https://github.com/QCYTSN/dsh-dafeiyu)。 [素材许可](src/assets/dafeiyu/LICENSE-MIT.txt)

二进制 ZIP 随附依赖许可声明和相应的 MPL 源码链接。
