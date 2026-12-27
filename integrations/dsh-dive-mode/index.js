/**
 * dsh-dive-mode — Host half.
 *
 * A global, persistent "Dive mode" switch shared by the Client button and every
 * agent. When ON, the Host registers a small system-prompt section instructing
 * every agent (all sessions, subagents included) to use OpenSkydive
 * (openskydive_*) as its default desktop driver. No chat message is sent.
 *
 * State is stored in <DSH home>/dive-mode.json (typically ~/.dsh/dive-mode.json)
 * so it survives DSH restarts.
 *
 * HTTP (same origin only):
 *   GET  /api/dsh-dive-mode/state   -> { ok, active }
 *   POST /api/dsh-dive-mode/state   { active: boolean } -> { ok, active }
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';

export const name = 'dsh-dive-mode';
export const inject = ['webServer', 'systemPrompt'];

const API = '/api/dsh-dive-mode';
const STATE_FILE = join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'dive-mode.json');

const DIVE_PROMPT = [
  '## Dive mode（全局开关 · 当前：开）',
  '用户已用输入框的 Dive 按钮开启了 Dive 模式（对所有会话与子代理生效）。在用户关闭前，把它当作你默认的桌面操作方式：',
  '- 桌面操作优先用 OpenSkydive 工具 `openskydive_*`：列窗口、读控件/OCR、点击、输入、滚动、拖拽、启动应用等。',
  '- 不要使用其他桌面驱动：不要调用 `desktop_*`、`cua_run_code` 或其他鼠标键盘/截屏工具。',
  '- 唯一例外是截图：需要看图时用 DSH 自带的 `desktop_look`；不要用 openskydive_observe_window（它返回的 base64 会把上下文撑爆）。',
  '- 开始一项桌面任务时先 `openskydive_session`（action=start，goal 写清任务，mode 默认 background）；关键步骤用 action=progress 带 step/total_steps/stage；任务完成后 action=end 写一句 summary。',
  '- 普通聊天、读写文件、检索资料等非桌面任务不受影响，不需要启动 OpenSkydive 会话。',
  '- 用户再点一次 Dive 按钮即可关闭；关闭后恢复平常的工具。若当时开着 OpenSkydive 会话，记得 end 并还原被停靠/调过透明度的窗口。',
].join('\n');

function readInitial() {
  try {
    const parsed = JSON.parse(readFileSync(STATE_FILE, 'utf8'));
    return Boolean(parsed && parsed.active === true);
  } catch {
    return false;
  }
}

function sendJson(res, status, payload) {
  if (res.writableEnded || res.destroyed) return;
  const body = Buffer.from(JSON.stringify(payload), 'utf8');
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': String(body.length),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function isSameOrigin(req) {
  const origin = req.headers.origin;
  if (typeof origin !== 'string' || origin === '') return true;
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

async function readJsonBody(req, limit = 4096) {
  let text = '';
  for await (const chunk of req) {
    text += chunk;
    if (text.length > limit) throw new Error('body too large');
  }
  text = text.trim();
  if (text === '') return {};
  const parsed = JSON.parse(text);
  return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
}

export function apply(ctx) {
  let active = readInitial();
  let disposeSection = null;

  const syncPrompt = () => {
    if (active && disposeSection === null) {
      disposeSection = ctx.systemPrompt.section({
        name: 'dsh-dive-mode:global',
        order: 500,
        text: DIVE_PROMPT,
      });
    } else if (!active && disposeSection !== null) {
      const dispose = disposeSection;
      disposeSection = null;
      try { dispose(); } catch { /* already disposed */ }
    }
  };

  const persist = (next) => {
    try {
      mkdirSync(dirname(STATE_FILE), { recursive: true });
      writeFileSync(STATE_FILE, JSON.stringify({ active: next, updatedAt: new Date().toISOString() }, null, 2), 'utf8');
    } catch (error) {
      console.warn('[dsh-dive-mode] could not persist state: ' + (error && error.message ? error.message : error));
    }
  };

  ctx.effect(() => {
    syncPrompt();
    return () => {
      if (disposeSection !== null) {
        const dispose = disposeSection;
        disposeSection = null;
        try { dispose(); } catch { /* ignore */ }
      }
    };
  }, 'dsh-dive-mode prompt section');

  ctx.webServer.register({
    kind: 'exact',
    path: `${API}/state`,
    handler: async (req, res) => {
      if (!isSameOrigin(req)) {
        sendJson(res, 403, { ok: false, error: 'cross-origin request rejected' });
        return;
      }
      if (req.method === 'GET') {
        sendJson(res, 200, { ok: true, active });
        return;
      }
      if (req.method !== 'POST') {
        sendJson(res, 405, { ok: false, error: 'use GET or POST' });
        return;
      }
      let body;
      try {
        body = await readJsonBody(req);
      } catch (error) {
        sendJson(res, 400, { ok: false, error: 'bad request: ' + (error && error.message ? error.message : error) });
        return;
      }
      if (typeof body.active !== 'boolean') {
        sendJson(res, 400, { ok: false, error: 'active must be a boolean' });
        return;
      }
      const next = body.active;
      if (next !== active) {
        active = next;
        persist(active);
      }
      try {
        syncPrompt();
      } catch (error) {
        sendJson(res, 500, { ok: false, error: 'prompt sync failed: ' + (error && error.message ? error.message : error) });
        return;
      }
      sendJson(res, 200, { ok: true, active });
    },
  });
}
