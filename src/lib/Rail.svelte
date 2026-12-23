<script lang="ts">
  import { BookOpen, ChartLine, LibraryBig, Settings, Search, Upload } from '@lucide/svelte'
  import Titlebar from './Titlebar.svelte'
  import type { AppView } from './types'
  import Tooltip from './components/Tooltip.svelte'
  import Button from './components/Button.svelte'

  let {
    view,
    open,
    onImport,
    onOpenChange,
    onNavigate
  }: {
    open: boolean
    view: AppView
    onImport: () => Promise<void>
    onOpenChange: () => void
    onNavigate: (view: AppView) => void
  } = $props()

  const destinations = [
    ['search', 'Search', Search],
    ['books', 'Books', LibraryBig],
    ['dictionary', 'Dictionary', BookOpen],
    ['statistics', 'Statistics', ChartLine]
  ] as const
</script>

<aside class={['flex w-14 shrink-0 flex-col bg-background py-2', open && 'border-r']}>
  <Titlebar />

  <div class="flex h-full flex-col items-center justify-center">
    <div
      class="item-hover flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground"
      onclick={onOpenChange}
    >
      <h2 class="text-lg font-medium">星</h2>
    </div>

    <ul class="mt-auto flex flex-col items-center gap-1">
      {#each destinations as [id, label, Icon] (id)}
        <li>
          <Tooltip tip={label}>
            <Button
              variant="ghost-primary"
              class={['size-10', view === id && 'bg-primary-glass text-primary']}
              onclick={() => onNavigate(id)}
            >
              <Icon class="size-4" />
            </Button>
          </Tooltip>
        </li>
      {/each}
      <li>
        <Tooltip tip="Importbook">
          <Button variant="default" class="size-10" onclick={onImport}>
            <Upload class="size-4" />
          </Button>
        </Tooltip>
      </li>
    </ul>

    <ul class="mt-auto">
      <li>
        <Tooltip tip="Settings">
          <Button variant="ghost-primary" class="size-10" onclick={() => onNavigate('settings')}>
            <Settings class="size-4" />
          </Button>
        </Tooltip>
      </li>
    </ul>
  </div>
</aside>
