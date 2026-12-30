<script lang="ts">
  import { BookOpen, ChartLine, LibraryBig, Settings, Search, Upload } from '@lucide/svelte'
  import type { AppView } from './types'
  import Button from './components/Button.svelte'
  import type { ClassValue } from 'svelte/elements'

  let {
    view,
    open,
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

<aside class={['flex w-14 shrink-0 flex-col bg-background py-2', className]}>
  <div class="flex h-full flex-col items-center justify-center">
    <div class="size-10"></div>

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
        <Button tip="Importbook" variant="default" class="size-10" onclick={onImport}>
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
