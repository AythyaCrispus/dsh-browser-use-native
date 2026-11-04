/**
 * Browser plugin's client half: the profile-directory form on the Plugins page.
 *
 * Registers into the plugin manager's `plugins.row.config` slot for this
 * bundle's row, so the field appears under Plugins → dsh-browser-use-native
 * → Configure. The owner passes `{ view, form }`; `form.mutate` persists the
 * value into the profile's cordis patch, and the Host recycles the browser so
 * the next tool call opens the configured profile.
 *
 * @module dsh-browser-use-native/client
 */

window.__ModuleLoader__.load({
  id: 'dsh-browser-use-native',
  factory: (require) => {
    const module = { exports: {} }
    const exports = module.exports

    const React = require('react')
    const h = React.createElement

    /** Dictionary namespace owned by this page. */
    const NS = 'browserUseNative'

    const zh = {
      description: '配置浏览器使用的 Chromium profile 目录，登录态和 cookie 会保存在这里。',
      title: '浏览器 profile',
      label: 'profile 目录',
      hint: '留空表示每次使用临时 profile（不保留登录态）。默认 ~/.dsh/browser-profile，支持 ~、%ENV%（Windows）和 ${ENV}。',
      placeholder: '~/.dsh/browser-profile',
      effective: '当前生效',
      temporary: '临时 profile（不保留登录态）',
      save: '保存',
      saved: '已保存，下一次打开浏览器时生效。',
      failed: '保存失败：请检查路径，或该配置被更高优先级的 patch 覆盖。',
      reset: '恢复默认',
      unavailable: '该插件当前未加载，暂时无法配置。',
      overridden: '已自定义',
    }

    const en = {
      description: 'Choose the Chromium profile directory used by the browser; logins and cookies live there.',
      title: 'Browser profile',
      label: 'Profile directory',
      hint: 'Leave empty for a temporary profile that keeps no logins. Defaults to ~/.dsh/browser-profile; ~, %ENV% (Windows) and ${ENV} are expanded.',
      placeholder: '~/.dsh/browser-profile',
      effective: 'In effect',
      temporary: 'Temporary profile (no saved logins)',
      save: 'Save',
      saved: 'Saved. It applies the next time the browser opens.',
      failed: 'Save failed: check the path, or a higher-priority patch overrides this value.',
      reset: 'Reset to default',
      unavailable: 'This plugin is not loaded, so it cannot be configured right now.',
      overridden: 'Customized',
    }

    const styles = {
      wrap: { display: 'flex', flexDirection: 'column', gap: '10px', maxWidth: '560px' },
      heading: { margin: 0, fontSize: '13px', fontWeight: 600 },
      label: { fontSize: '12px', opacity: 0.75 },
      input: {
        width: '100%',
        boxSizing: 'border-box',
        padding: '8px 10px',
        font: 'inherit',
        fontSize: '13px',
        color: 'inherit',
        background: 'transparent',
        border: '1px solid color-mix(in srgb, currentColor 22%, transparent)',
        borderRadius: '8px',
        outline: 'none',
      },
      row: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' },
      hint: { fontSize: '11px', lineHeight: 1.5, opacity: 0.6, margin: 0 },
      effective: { fontSize: '11px', opacity: 0.75, margin: 0, wordBreak: 'break-all' },
      notice: { fontSize: '11px', margin: 0 },
      error: { fontSize: '11px', margin: 0, color: 'var(--dsh-color-danger, #d9534f)' },
      button: {
        padding: '6px 12px',
        font: 'inherit',
        fontSize: '12px',
        color: 'inherit',
        background: 'color-mix(in srgb, currentColor 10%, transparent)',
        border: '1px solid color-mix(in srgb, currentColor 20%, transparent)',
        borderRadius: '7px',
        cursor: 'pointer',
      },
      buttonPrimary: {
        padding: '6px 12px',
        font: 'inherit',
        fontSize: '12px',
        color: 'var(--dsh-color-on-accent, #fff)',
        background: 'var(--dsh-color-accent, #4d6bfe)',
        border: '1px solid transparent',
        borderRadius: '7px',
        cursor: 'pointer',
      },
    }

    /** One labeled button with the plugin's minimal styling. */
    function Button({ primary, disabled, onClick, children }) {
      return h(
        'button',
        {
          type: 'button',
          disabled,
          onClick,
          style: primary ? styles.buttonPrimary : styles.button,
        },
        children,
      )
    }

    /**
     * Render the summary or the profile-directory form.
     * @param props - `t` (page dictionary), `view` ('summary' | 'page'), `form`
     * ({ state, mutate }) supplied by the Plugins page.
     */
    function BrowserProfilePage(props) {
      const { t, view, form } = props
      const state = form?.state
      const current = state?.value?.userDataDir ?? ''
      const [draft, setDraft] = React.useState(current)
      const [busy, setBusy] = React.useState(false)
      const [notice, setNotice] = React.useState(null)

      React.useEffect(() => {
        setDraft(current)
      }, [current])

      if (view === 'summary') return t('description')
      if (!form || !state) return h('p', { style: styles.hint }, t('unavailable'))

      const writable = state.writable !== false
      const overridden = state.user !== null && state.user !== undefined && 'userDataDir' in state.user

      const submit = async (value) => {
        setBusy(true)
        setNotice(null)
        try {
          const ok = await form.mutate(
            value === null
              ? [{ op: 'unset', path: ['userDataDir'] }]
              : [{ op: 'set', path: ['userDataDir'], value }],
            state.revision,
          )
          setNotice(ok ? 'saved' : 'failed')
        } catch (_error) {
          setNotice('failed')
        } finally {
          setBusy(false)
        }
      }

      return h(
        'div',
        { style: styles.wrap },
        h('h4', { style: styles.heading }, t('title')),
        h('label', { style: styles.label }, t('label')),
        h('input', {
          type: 'text',
          style: styles.input,
          value: draft,
          placeholder: t('placeholder'),
          disabled: busy || !writable,
          spellCheck: false,
          onChange: (event) => setDraft(event.target.value),
          onKeyDown: (event) => {
            if (event.key === 'Enter' && writable && !busy) submit(draft.trim())
          },
        }),
        h('p', { style: styles.hint }, t('hint')),
        h(
          'p',
          { style: styles.effective },
          `${t('effective')}: ${current === '' ? t('temporary') : current}`,
          overridden ? ` · ${t('overridden')}` : '',
        ),
        h(
          'div',
          { style: styles.row },
          h(
            Button,
            { primary: true, disabled: busy || !writable, onClick: () => submit(draft.trim()) },
            busy ? '…' : t('save'),
          ),
          h(Button, { disabled: busy || !writable, onClick: () => submit(null) }, t('reset')),
        ),
        notice === 'saved' ? h('p', { style: styles.notice }, t('saved')) : null,
        notice === 'failed' ? h('p', { style: styles.error }, t('failed')) : null,
      )
    }

    const inject = ['slots', 'locale']

    /**
     * Mount the row's configuration page.
     * @param ctx - browser plugin context.
     */
    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'browser-use-native:dictionaries')
      ctx.effect(
        () =>
          ctx.slots.inject('plugins.row.config', () =>
            ctx.slots.register(
              {
                name: 'plugins.row.config',
                key: 'dsh-browser-use-native#browser-use-native',
                locale: NS,
              },
              BrowserProfilePage,
            ),
          ),
        'browser-use-native:profile-page',
      )
    }

    exports.inject = inject
    exports.apply = apply
    return module.exports
  },
})
