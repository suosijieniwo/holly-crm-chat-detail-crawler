# 合力 CRM 聊天记录导出工具

把合力 CRM 的聊天记录保存为 Excel。可以导出后台筛选出的全部会话，也可以直接粘贴一列会话 ID，只导出指定的记录。

## 下载 v1.1.6

[Windows 64 位免安装版](https://github.com/suosijieniwo/holly-crm-chat-detail-crawler/releases/download/v1.1.6/Holly-CRM-Chat-Exporter-v1.1.6.exe) · [Mac Apple 芯片 · DMG](https://github.com/suosijieniwo/holly-crm-chat-detail-crawler/releases/download/v1.1.6/Holly-CRM-Chat-Exporter-v1.1.6-mac-arm64.dmg) · [Mac Intel 芯片 · DMG](https://github.com/suosijieniwo/holly-crm-chat-detail-crawler/releases/download/v1.1.6/Holly-CRM-Chat-Exporter-v1.1.6-mac-x86_64.dmg)

Mac 版尚未经过 Apple 公证，系统可能阻止启动。两种系统都需要安装 Microsoft Edge。

[使用说明](docs/user-guide-zh-CN.md) · [更新记录与校验文件](https://github.com/suosijieniwo/holly-crm-chat-detail-crawler/releases/tag/v1.1.6) · [历史版本](https://github.com/suosijieniwo/holly-crm-chat-detail-crawler/releases)

![按会话 ID 导出，图中为示例数据](docs/images/desktop-v1.1.6.png)

## 在 Mac 上安装

在苹果菜单中打开「关于本机」。显示 Apple M 系列芯片时选 ARM64，显示 Intel 处理器时选 x86_64。

双击 DMG，把左侧的应用拖入右侧的「应用程序」文件夹。复制完成后，推出磁盘映像，从「应用程序」启动。

![DMG 安装示意图，图标外观随 macOS 版本而异](docs/images/mac-install-v1.1.6.png)

## 切换导出方式

点击左侧选项，或按住选中的一项拖到另一项。拖动时鼠标保持手形，松手后切换。选中「按会话 ID」后，输入框会出现在 Excel 保存位置下方。

![在后台筛选和按会话 ID 之间拖动切换](docs/images/scope-v1.1.6.gif)

## 怎么导出

启动桌面应用，点「打开后台」。在工具打开的 Edge 中登录，进入「会话记录高级查询」，点一次「查询」。导出期间请保持网页打开。

| 想导出的范围 | 操作 |
| --- | --- |
| 某天、某个渠道或某位客服的会话 | 在网页上设好条件再查询，回到工具左侧选「后台筛选」 |
| 手里的会话 ID 清单 | 选「按会话 ID」，粘贴整列 ID。重复的只查一次，未找到的会在汇总表中标为「未匹配」 |

默认导出用户和客服的消息。需要机器人回复时，勾选「机器人」。点「开始导出」，首次使用时选择保存文件夹。

## 怎么核对结果

Excel 保存后，工具会发送系统通知。点击通知可定位文件。

先看 **会话汇总**，每条会话占一行。按「导出状态」筛出需要复查的记录，再到 **消息明细** 按会话 ID 查看聊天内容。图片、语音和附件只保留链接，系统通知不导出。

中途要退出，点「停止并保留进度」。下次用相同的筛选条件或同一批 ID 继续。已成功的会话会复用本机记录，所以进度可能从一个较大的数字开始。

## 使用范围

目前适配 `a8.7x24cc.com` 的高级查询页面，需要 Microsoft Edge 和有查询权限的账号。工具只读取会话列表和消息详情。请妥善保管本机缓存和导出的 Excel。

批量 ID 导出已用模拟数据验证。首次在实际后台使用时，建议先用几条已知会话核对结果。

## 从源码运行

在 Windows 或 macOS 上安装 Node.js 24 或更高版本，在项目目录执行以下命令。

```powershell
npm ci
npx --no-install install-electron
npm run desktop
```

- `npm run build` 编译 TypeScript，之后可用 `npm start` 启动命令行版。
- `npm run package:portable` 在 `release` 目录生成 Windows 免安装版。
- `npm run package:mac` 在 Mac 上为当前芯片生成 DMG，保存在 `release` 目录。

[本机数据位置](docs/user-guide-zh-CN.md#本机文件位置) · [MIT 许可证](LICENSE)

本项目由第三方开发，与合力 CRM 官方无隶属关系。
