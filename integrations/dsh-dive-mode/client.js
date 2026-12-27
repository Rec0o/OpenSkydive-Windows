window.__ModuleLoader__.load({
  id: '@local/dsh-dive-mode',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const STORAGE_KEY = 'dsh-dive-mode.active';
    const MESSAGE_ON = '【Dive 模式 · 开】请切换到 OpenSkydive 驱动器（openskydive_* 工具）操作桌面，并用 openskydive_session 汇报进度；不要再使用其他桌面驱动。';
    const MESSAGE_OFF = '【Dive 模式 · 关】请结束 OpenSkydive 会话（openskydive_session end）并恢复被停靠/调过透明度的窗口，然后收尾。';

    const listeners = new Set();
    let active = false;
    try { active = localStorage.getItem(STORAGE_KEY) === '1'; } catch (e) { /* private mode: memory only */ }
    function setActive(value) {
      active = Boolean(value);
      try { localStorage.setItem(STORAGE_KEY, active ? '1' : '0'); } catch (e) { /* ignore */ }
      for (const fn of listeners) { try { fn(); } catch (e) { /* ignore */ } }
    }

    const CSS_ID = 'dsh-dive-mode-style';
    const CSS = [
      '.dsh-dive-btn{display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 9px;margin:0 2px 0 0;border:1px solid transparent;border-radius:9px;background:transparent;color:var(--dsw-alias-label-secondary,#8b93a0);font:600 12px/1 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:.02em;cursor:pointer;user-select:none;flex:none;transition:background-color .15s ease,color .15s ease,border-color .15s ease,box-shadow .15s ease;}',
      '.dsh-dive-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14));color:var(--dsw-alias-label-primary,#e6e8eb);}',
      '.dsh-dive-btn:focus-visible{outline:2px solid #22d3ee;outline-offset:1px;}',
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

    function DiveButton(props) {
      const inputActions = props.inputActions;
      const draft = props.useInput ? props.useInput(s => s.draft) : '';
      const [on, setOn] = React.useState(active);
      React.useEffect(() => {
        ensureStyle();
        const update = () => setOn(active);
        listeners.add(update);
        return () => { listeners.delete(update); };
      }, []);
      // Esc×2 within 600 ms is OpenSkydive's global stop: let the indicator follow it.
      React.useEffect(() => {
        let last = 0;
        const onKey = (event) => {
          if (event.key !== 'Escape' || event.repeat) return;
          const now = Date.now();
          if (now - last < 600) { last = 0; if (active) setActive(false); } else { last = now; }
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
      }, []);
      const toggle = () => {
        if (!inputActions) return;
        const text = on ? MESSAGE_OFF : MESSAGE_ON;
        const prefix = (typeof draft === 'string' && draft.trim() !== '') ? '\n' : '';
        let ok = false;
        try {
          const span = inputActions.captureInsertion();
          if (span !== undefined && span !== null && typeof inputActions.insertText === 'function') {
            ok = inputActions.insertText(prefix + text, span);
          }
        } catch (e) { ok = false; }
        if (!ok) {
          const existing = (typeof draft === 'string' && draft.trim() !== '') ? draft.replace(/\s+$/, '') + '\n' : '';
          inputActions.setDraft(existing + text);
        }
        setActive(!on);
        inputActions.submit();
      };
      return h('button', {
        type: 'button',
        className: 'dsh-dive-btn',
        'data-active': on ? 'true' : 'false',
        'aria-pressed': on ? 'true' : 'false',
        'aria-label': on ? '退出 Dive 模式' : '进入 Dive 模式',
        title: on
          ? 'Dive 模式已开：点击退出（让 AI 结束 OpenSkydive 会话并收尾）'
          : 'Dive 模式：让 AI 用 OpenSkydive 驱动桌面并显示 HUD 进度；再点一次退出',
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
