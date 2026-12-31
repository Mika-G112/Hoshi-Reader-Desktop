<script lang="ts">
  import { getVersion } from '@tauri-apps/api/app'
  import { invoke } from '@tauri-apps/api/core'
  import { persisted } from './persisted.svelte'
  import { globalDialog } from './globalDialog.svelte'

  import Dialog from './components/Dialog.svelte'
  import Button from './components/Button.svelte'

  const seen = persisted('changelog', { lastVersion: '' })
  const releases = 'https://api.github.com/repos/Manhhao/Hoshi-Reader-Desktop/releases'

  let pending = $state(false)
  const isOpen = globalDialog(() => pending)
  let version = $state('')
  let releaseTitle = $state('')
  let notes = $state('')

  function markSeen() {
    seen.config.lastVersion = version
    seen.save()
  }

  async function load() {
    version = await getVersion()
    if (!seen.config.lastVersion) return markSeen()
    if (seen.config.lastVersion === version) return
    const response = await fetch(`${releases}/tags/v${version}`, {
      headers: { Accept: 'application/vnd.github.html+json' }
    })
    if (response.status === 404) return markSeen()
    if (!response.ok) return
    const release = await response.json()
    releaseTitle = release.name || release.tag_name
    notes = release.body_html ?? ''
    if (!notes) return markSeen()
    pending = true
  }

  load().catch(() => {})

  function setOpen(next: boolean) {
    if (pending && !next) markSeen()
    pending = next
  }

  function openLinksExternally(node: HTMLElement) {
    function openLink(event: MouseEvent) {
      const link = event.target instanceof Element && event.target.closest('a[href]')
      if (!(link instanceof HTMLAnchorElement)) return
      event.preventDefault()
      invoke('open_external', { url: link.href })
    }
    node.addEventListener('click', openLink)
    return () => node.removeEventListener('click', openLink)
  }
</script>

<Dialog
  bind:open={isOpen, setOpen}
  class="flex max-h-[85dvh] flex-col gap-3 p-4 sm:max-w-xl!"
  showCloseButton={false}
  closeOnOutside={false}
>
  {#snippet title({ props })}
    <h3 {...props} class="text-center text-base font-semibold">{releaseTitle}</h3>
  {/snippet}
  <div
    class="max-h-[60vh] min-h-0 scroll-fade-y overflow-y-auto overscroll-contain px-1 text-sm wrap-anywhere select-text [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2 [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_h1]:mt-3 [&_h1]:font-semibold [&_h2]:mt-3 [&_h2]:font-semibold [&_h3]:mt-3 [&_h3]:font-semibold [&_li]:my-0.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-2 [&_pre]:overflow-x-auto [&_ul]:list-disc [&_ul]:pl-5"
    {@attach openLinksExternally}
  >
    {@html notes}
  </div>
  <Button class="h-8 shrink-0" onclick={() => setOpen(false)}>Continue</Button>
</Dialog>
