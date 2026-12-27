window.__ModuleLoader__.load({
  id: '@local/dsh-dive-mode',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const STATE_URL = '/api/dsh-dive-mode/state';

    const listeners = new Set();
    let active = false;
    let saving = 0;
    function publish(value) {
      active = value === true;
      for (const fn of listeners) { try { fn(); } catch (e) { /* ignore */ } }
    }
    async function loadState() {
      if (saving > 0) return;
      try {
        const response = await fetch(STATE_URL, { method: 'GET', cache: 'no-store', signal: AbortSignal.timeout(4000) });
        if (!response.ok) return;
        const data = await response.json();
        if (data && data.ok && typeof data.active === 'boolean' && saving === 0) publish(data.active);
      } catch (e) { /* Host half not ready yet: keep the current look */ }
    }
    async function saveState(next) {
      saving += 1;
      try {
        const response = await fetch(STATE_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ active: next === true }),
          cache: 'no-store',
          signal: AbortSignal.timeout(6000),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data || data.ok !== true) {
          throw new Error((data && data.error) || ('HTTP ' + response.status));
        }
        publish(data.active === true);
      } finally {
        saving -= 1;
      }
    }

    const CSS_ID = 'dsh-dive-mode-style';
    const CSS = [
      '.dsh-dive-btn{display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 9px;margin:0 2px 0 0;border:1px solid transparent;border-radius:9px;background:transparent;color:var(--dsw-alias-label-secondary,#8b93a0);font:600 12px/1 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:.02em;cursor:pointer;user-select:none;flex:none;transition:background-color .15s ease,color .15s ease,border-color .15s ease,box-shadow .15s ease;}',
      '.dsh-dive-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14));color:var(--dsw-alias-label-primary,#e6e8eb);}',
      '.dsh-dive-btn:focus-visible{outline:2px solid #22d3ee;outline-offset:1px;}',
      '.dsh-dive-btn:disabled{opacity:.6;cursor:default;}',
      '.dsh-dive-btn[data-active="true"]{color:#ecfeff;background:linear-gradient(135deg,rgba(8,145,178,.95),rgba(13,148,136,.92));border-color:rgba(103,232,249,.38);box-shadow:0 0 0 1px rgba(34,211,238,.14),0 0 14px rgba(34,211,238,.28);}',
      '.dsh-dive-btn[data-active="true"]:hover{filter:brightness(1.08);color:#fff;background:linear-gradient(135deg,rgba(8,145,178,.98),rgba(13,148,136,.96));}',
      '.dsh-dive-dot{width:6px;height:6px;border-radius:50%;background:#22d3ee;display:none;box-shadow:0 0 0 0 rgba(34,211,238,.6);animation:dsh-dive-pulse 1.8s ease-out infinite;}',
      '.dsh-dive-btn[data-active="true"] .dsh-dive-dot{display:inline-block;}',
      '@keyframes dsh-dive-pulse{0%{box-shadow:0 0 0 0 rgba(34,211,238,.6);}70%{box-shadow:0 0 0 5px rgba(34,211,238,0);}100%{box-shadow:0 0 0 0 rgba(34,211,238,0);}}',
      '@media (prefers-reduced-motion: reduce){.dsh-dive-dot{animation:none;}}',
    ].join('\n');

    function ensureStyle() {
      if (document.getElementById(CSS_ID) !== null) return;
      const style = document.createElement('style');
      style.id = CSS_ID;
      style.textContent = CSS;
      document.head.appendChild(style);
    }

    function DiveIcon() {
      return h('svg', { viewBox: '0 0 20 20', width: 15, height: 15, 'aria-hidden': true, style: { display: 'block' } },
        h('path', {
          d: 'M2.2 7.1c0-1 .8-1.8 1.8-1.8h12c1 0 1.8.8 1.8 1.8v3.1c0 2.3-1.8 4.1-4.1 4.1-1.4 0-2.5-.8-3.7-1.9-1.2 1.1-2.3 1.9-3.7 1.9-2.3 0-4.1-1.8-4.1-4.1V7.1Z',
          fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinejoin: 'round',
        }),
        h('circle', { cx: 6.4, cy: 8.9, r: 1.15, fill: 'currentColor' }),
        h('circle', { cx: 13.6, cy: 8.9, r: 1.15, fill: 'currentColor' }),
      );
    }

    function DiveButton() {
      const [on, setOn] = React.useState(active);
      const [busy, setBusy] = React.useState(false);
      const [errorText, setErrorText] = React.useState('');
      React.useEffect(() => {
        ensureStyle();
        const update = () => setOn(active);
        listeners.add(update);
        loadState();
        const timer = setInterval(() => {
          if (document.visibilityState === 'visible') loadState();
        }, 2500);
        return () => {
          listeners.delete(update);
          clearInterval(timer);
        };
      }, []);
      const toggle = async () => {
        if (busy) return;
        setBusy(true);
        setErrorText('');
        try {
          await saveState(!on);
        } catch (e) {
          setErrorText(String((e && e.message) || e));
        } finally {
          setBusy(false);
        }
      };
      const title = errorText !== ''
        ? ('Dive 开关失败：' + errorText)
        : on
          ? 'Dive 模式已开：所有后续对话默认用 OpenSkydive 操作桌面。点击关闭。'
          : 'Dive 模式：点击开启后，所有后续对话默认用 OpenSkydive 操作桌面（不发送聊天消息，后台生效）。';
      return h('button', {
        type: 'button',
        className: 'dsh-dive-btn',
        'data-active': on ? 'true' : 'false',
        'aria-pressed': on ? 'true' : 'false',
        'aria-label': on ? '退出 Dive 模式' : '进入 Dive 模式',
        title,
        disabled: busy,
        onClick: toggle,
      }, h(DiveIcon), h('span', { className: 'dsh-dive-dot', 'aria-hidden': true }), h('span', null, 'Dive'));
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ensureStyle();
        ctx.slots.inject('conversation.input.right', () => ctx.slots.register({
          name: 'conversation.input.right',
          id: 'dsh-dive-mode',
          order: 20,
        }, DiveButton));
      },
    };
  },
});
