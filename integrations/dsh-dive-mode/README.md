# Dive 模式按钮（DSH 插件）

DeepSeek Harness（DSH）0.3.x 的聊天栏小按钮，位置在输入框右侧工具行、**模型选择器左边**。

## 它做什么

- 未开启：灰色潜水面镜图标 + `Dive`。点一下 → 向当前会话发送一条消息：请 agent 切换到 OpenSkydive 驱动器（`openskydive_*` 工具）操作桌面，并用 `openskydive_session` 汇报进度。
- 已开启：青蓝渐变高亮 + 呼吸圆点。再点一下 → 发送退出指令：结束 OpenSkydive 会话并恢复窗口。
- 连按两次 `Esc`（OpenSkydive 的全局停止手势）时，按钮指示也会自动熄灭。

它只负责「模式开关 + 发一条给 agent 的指令」，不直接移动鼠标；真正的桌面动作由已安装的 OpenSkydive DSH 插件完成。这样截屏、权限、审批仍走 DSH 自己的链路，避免第二个悬浮窗。

## 安装（本地）

```
plugin_manager install_bundle target="<本目录的绝对路径>"
```

确认返回的 `application` 为 `applied`，再回读 `plugin_manager list_bundles`。无需手改 profile 的 `package.json` / `cordis.patch.yml`。

## 卸载

```
plugin_manager set_bundle target=dsh-dive-mode enabled=false
```

## 已知边界

- DSH 侧栏/客户端若缓存旧列表，可能需要重启 DSH 后按钮才出现。
- 开启状态仅保存在浏览器 localStorage 与 OpenSkydive Esc×2 的联动里；若 OpenSkydive 进程重启或 HUD 自己超时，按钮亮着不代表 MCP 会话仍在——以 `openskydive_session status` 为准。
- 本按钮向会话注入一条普通用户消息，会显示在对话里。
