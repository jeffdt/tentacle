(function () {
  'use strict';

  const root = (typeof window !== 'undefined') ? window : globalThis;
  root.Tentacle = root.Tentacle || {};

  const DROPDOWN_CLASS = 'tentacle-dropdown';
  const TRIGGER_CLASS = 'tentacle-btn tentacle-trigger';
  const MENU_CLASS = 'tentacle-menu';
  const MENU_ITEM_CLASS = 'tentacle-menu-item';
  const CARET_CLASS = 'tentacle-caret';

  function buildMenuItem({ text, action }, href) {
    const a = document.createElement('a');
    a.className = MENU_ITEM_CLASS;
    a.href = href;
    a.title = `${text} via Tentacle (action=${action})`;
    a.textContent = text;
    return a;
  }

  /**
   * A menu row that opens a small text popover; submitting fires the button's
   * URL with the typed text as the `input` param. `link(action, input)` builds
   * that URL.
   */
  function buildInputItem({ text, action, placeholder }, link, closeMenu, signal) {
    const wrap = document.createElement('div');
    wrap.className = 'tentacle-menu-prompt-wrap';

    const row = document.createElement('a');
    row.className = MENU_ITEM_CLASS;
    row.href = '#';
    row.title = `${text} via Tentacle (action=${action}, asks for input)`;
    row.dataset.tentacleInput = '1';
    row.textContent = text;

    const popover = document.createElement('div');
    popover.className = 'tentacle-menu-prompt-popover';
    popover.style.display = 'none';

    const heading = document.createElement('div');
    heading.className = 'tentacle-menu-prompt-heading';
    heading.textContent = text;
    popover.appendChild(heading);

    const input = document.createElement('textarea');
    input.className = 'tentacle-menu-prompt-input';
    input.rows = 4;
    input.placeholder = placeholder || text;
    popover.appendChild(input);

    const actions = document.createElement('div');
    actions.className = 'tentacle-menu-prompt-actions';

    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'tentacle-menu-prompt-cancel';
    cancel.textContent = 'Cancel';

    const send = document.createElement('button');
    send.type = 'button';
    send.className = 'tentacle-menu-prompt-send';
    send.textContent = 'Send';

    actions.appendChild(cancel);
    actions.appendChild(send);
    popover.appendChild(actions);

    wrap.appendChild(row);
    wrap.appendChild(popover);

    function closePopover() {
      popover.style.display = 'none';
      input.value = '';
    }

    function submit() {
      const value = input.value.trim();
      if (!value) return;
      const url = link(action, value);
      closePopover();
      closeMenu();
      location.href = url;
    }

    function positionPopover() {
      const menu = wrap.parentElement;
      if (!menu) return;
      const menuRect = menu.getBoundingClientRect();
      const viewportWidth = window.innerWidth || document.documentElement.clientWidth;
      const POPOVER_WIDTH = 280;
      const GAP = 6;
      const fitsRight = (viewportWidth - menuRect.right) >= POPOVER_WIDTH + GAP;
      if (fitsRight) {
        popover.style.left = `calc(100% + ${GAP}px)`;
        popover.style.right = 'auto';
      } else {
        popover.style.right = `calc(100% + ${GAP}px)`;
        popover.style.left = 'auto';
      }
    }

    row.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const menu = wrap.parentElement;
      if (menu) {
        menu.querySelectorAll('.tentacle-menu-prompt-popover').forEach((p) => {
          if (p !== popover) {
            p.style.display = 'none';
          }
        });
      }
      const isOpen = popover.style.display === 'block';
      if (isOpen) {
        popover.style.display = 'none';
      } else {
        positionPopover();
        popover.style.display = 'block';
        setTimeout(() => input.focus(), 0);
      }
    }, { signal });

    popover.addEventListener('click', (e) => e.stopPropagation(), { signal });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        submit();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        popover.style.display = 'none';
      }
    }, { signal });

    send.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      submit();
    }, { signal });

    cancel.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      closePopover();
    }, { signal });

    return wrap;
  }

  /**
   * Build the tentacle trigger plus its menu. `buttons` is the configured list
   * for the surface; `link(action, input)` builds a click URL; `signal` aborts
   * every listener when the container is torn down; `triggerTitle` overrides
   * the default tooltip (used for the stale-config warning).
   */
  function buildDropdown({ buttons, link, signal, triggerTitle }) {
    const wrap = document.createElement('span');
    wrap.className = DROPDOWN_CLASS;

    const trigger = document.createElement('button');
    trigger.className = TRIGGER_CLASS;
    trigger.type = 'button';
    trigger.title = triggerTitle || `Tentacle launcher (${buttons.length} actions)`;
    trigger.innerHTML = `${root.Tentacle.ICONS.tentacle}<svg class="${CARET_CLASS}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false" fill="currentColor"><path d="M2 4.5l4 4 4-4z"/></svg>`;

    const menu = document.createElement('div');
    menu.className = MENU_CLASS;
    menu.style.display = 'none';

    let isOpen = false;

    function close() {
      if (!isOpen) return;
      isOpen = false;
      menu.style.display = 'none';
      menu.querySelectorAll('.tentacle-menu-prompt-popover').forEach((p) => {
        p.style.display = 'none';
      });
    }

    function toggle(e) {
      e.preventDefault();
      e.stopPropagation();
      if (isOpen) {
        close();
      } else {
        isOpen = true;
        menu.style.display = 'block';
      }
    }

    for (const btn of buttons) {
      if (btn.input) {
        menu.appendChild(buildInputItem(btn, link, close, signal));
      } else {
        menu.appendChild(buildMenuItem(btn, link(btn.action)));
      }
    }

    trigger.addEventListener('click', toggle, { signal });

    document.addEventListener('click', (e) => {
      if (isOpen && !wrap.contains(e.target)) close();
    }, { signal });

    document.addEventListener('keydown', (e) => {
      if (isOpen && e.key === 'Escape') close();
    }, { signal });

    menu.addEventListener('click', (e) => {
      if (e.target.closest('a')) close();
    }, { signal });

    wrap.appendChild(trigger);
    wrap.appendChild(menu);
    return wrap;
  }

  root.Tentacle.buildDropdown = buildDropdown;
})();
