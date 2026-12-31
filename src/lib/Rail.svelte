<script lang="ts">
  import { BookOpen, ChartLine, LibraryBig, Settings, Search, Upload } from '@lucide/svelte'
  import type { AppView } from './types'
  import Button from './components/Button.svelte'
  import type { ClassValue } from 'svelte/elements'
  import Titlebar from './Titlebar.svelte'
  import logo from '../../src-tauri/icons/icon.png'
  import { isMac, isWindows } from './platform'

  let {
    view,
    open = $bindable(),
    onImport,
    onNavigate,
    class: className
  }: {
    open: boolean
    view: AppView
    onImport: () => Promise<void>
    onNavigate: (view: AppView) => void
    class?: ClassValue
  } = $props()

  const destinations = [
    ['search', 'Search', Search],
    ['books', 'Books', LibraryBig],
    ['dictionary', 'Dictionary', BookOpen],
    ['statistics', 'Statistics', ChartLine]
  ] as const
</script>

<aside class={['flex w-16 shrink-0 flex-col bg-background', isMac ? 'pt-7 pb-2' : ' py-2', className]}>
  <Titlebar class="h-2 w-16" />
  <div class="flex h-full flex-col items-center justify-center">
    <button
      type="button"
      aria-expanded={open}
      disabled={view !== 'books' && view !== 'settings'}
      class="item-hover flex size-10 items-center justify-center overflow-hidden rounded-xl bg-primary text-primary-foreground"
      onclick={() => (open = !open)}
    >
      <img src={logo} class="size-10 object-cover" alt="" />
    </button>

    <ul class="mt-auto flex flex-col items-center gap-1">
      {#each destinations as [id, label, Icon] (id)}
        <li>
          <Button
            variant="ghost-primary"
            class={['size-10', view === id && 'bg-primary-glass text-primary']}
            onclick={() => onNavigate(id)}
            tip={label}
          >
            <Icon class="size-4" />
          </Button>
        </li>
      {/each}
      <li>
        <Button tip="Import Book" variant="default" class="size-10" onclick={onImport}>
          <Upload class="size-4" />
        </Button>
      </li>
    </ul>

    <ul class="mt-auto">
      <li>
        <Button
          tip="Settings"
          variant="ghost-primary"
          class={['size-10', view === 'settings' && 'bg-primary-glass text-primary']}
          onclick={() => onNavigate('settings')}
        >
          <Settings class="size-4" />
        </Button>
      </li>
    </ul>
  </div>
</aside>
