# Dive 模式按钮（DSH 插件）

DeepSeek Harness（DSH）0.3.x 的聊天栏小按钮，位置在输入框右侧工具行、**模型选择器左边**。

## 它做什么

- 未开启：灰色潜水面镜图标 + `Dive`。
- 已开启：青蓝渐变高亮 + 呼吸圆点。
- **点一下就是一个全局后台开关**：不发送任何聊天消息。开启后，插件宿主端在系统提示里挂上一段 `Dive mode（当前：开）` 的说明——所有会话、子代理、后续对话默认都优先用 OpenSkydive 工具（`openskydive_*`）做桌面操作，用 `openskydive_session` 汇报进度；不再使用 `desktop_*`/`cua_run_code` 等其他桌面驱动（唯一例外：需要看图时仍用 DSH 自带 `desktop_look`）。
- 再点一次关闭，恢复平常的工具；状态写入 `~/.dsh/dive-mode.json`，DSH 重启后仍保持，所有窗口共用同一个状态（按钮每 2.5 秒同步一次）。
- 开关失败时按钮的悬停提示会显示错误（例如宿主端未就绪）。

它只负责「全局开关 + 系统提示注入」，不直接移动鼠标；真正的桌面动作由已安装的 OpenSkydive DSH 插件完成。

## 工作原理

- **Host 半边**（`index.js`）：读取/保存 `~/.dsh/dive-mode.json`；注册同源 HTTP 路由 `GET/POST /api/dsh-dive-mode/state`；开启时调用 `ctx.systemPrompt.section({ name: 'dsh-dive-mode:global', order: 500, text })` 挂上一段全局系统提示，关闭时注销。
- **Client 半边**（`client.js`）：只把一个按钮注册到 `conversation.input.right` 槽位（模型选择器左边），点击时 `fetch` 宿主路由切换开关。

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

- 系统提示在**下一次模型请求**时生效：开启的瞬间正在流式输出的那一步不会被改写，随后的步骤/回合都会带上。
- 这是「默认行为」约束（提示级别），不是硬性工具封锁；如果 agent 仍调用旧工具，请在会话里直接纠正它。
- DSH 侧栏/客户端若缓存旧列表，可能需要重启 DSH 后按钮才出现。
- 旧的 v0.1 行为（点击发一条聊天消息 + localStorage 指示）已移除。
