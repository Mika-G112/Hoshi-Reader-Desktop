<script lang="ts">
  import { Eye, EyeOff, FolderCog, Menu, Pencil, Plus, Trash2 } from '@lucide/svelte'
  import SettingToggle from './SettingToggle.svelte'
  import { shellConfig, saveShellConfig } from './shellConfig.svelte'
  import { createShelf, deleteShelf, moveShelves, renameShelf, shelves } from './shelves.svelte'
  import { Sortable } from './sortable.svelte'
  import Button from './components/Button.svelte'
  import Toast from './Toast.svelte'
  import Dialog from './components/Dialog.svelte'
  import AlertDialog from './components/AlertDialog.svelte'
  import Switch from './components/Switch.svelte'

  let { onRename }: { onRename: (name: string, newName: string) => void } = $props()

  let renameDialogOpen = $state(false)
  let addDialogOpen = $state(false)
  let removeDialogOpen = $state(false)

  let newShelfName = $state('')
  let removeName = $state('')
  let renameName = $state('')
  let renameText = $state('')
  let toast = $state<ReturnType<typeof Toast>>()
  const renamedName = $derived(renameText.trim().normalize('NFC'))
  const canRename = $derived(renamedName !== '' && !shelves.list.some(shelf => shelf.name === renamedName))

  const sort = new Sortable({ list: () => shelves.list, commit: moveShelves })

  export async function removeShelf() {
    await deleteShelf(removeName)
    removeDialogOpen = false
    setHidden(removeName, false)
  }

  export function setHidden(name: string, hidden: boolean) {
    const rest = shellConfig.hiddenShelves.filter(shelf => shelf !== name)
    shellConfig.hiddenShelves = hidden ? [...rest, name] : rest
    saveShellConfig()
  }

  export function openRename(name: string) {
    renameName = name
    renameText = name
    renameDialogOpen = true
  }

  export function openAddShelf() {
    addDialogOpen = true
  }

  export function openRemove(name: string) {
    removeDialogOpen = true
    removeName = name
  }

  async function saveRename() {
    if (!canRename) return
    const newName = renamedName
    renameDialogOpen = false
    await renameShelf(renameName, newName)
    shellConfig.hiddenShelves = shellConfig.hiddenShelves.map(shelf => (shelf === renameName ? newName : shelf))
    saveShellConfig()
    onRename(renameName, newName)
  }

  async function add() {
    const name = newShelfName.trim().normalize('NFC')
    if (!name) return
    const message = await createShelf(name)
    if (message) {
      toast?.show(message, 'error')
      newShelfName = ''
      return
    }
    addDialogOpen = false
    newShelfName = ''
  }
</script>

<Dialog class="p-4">
  {#snippet trigger({ props })}
    <Button {...props} variant="ghost" class="size-6">
      <FolderCog class="size-4" />
    </Button>
  {/snippet}

  {#snippet title({ props })}
    <h3 {...props} class="mb-2 text-center text-base font-semibold">Manage Shelves</h3>
  {/snippet}
  <div class="flex flex-col">
    <div>
      <div class="flex h-8 items-center justify-between px-0.5">
        <span class="text-sm">Series Shelves</span>
        <Switch bind:checked={shellConfig.showSeries} onchange={saveShellConfig} />
      </div>
      <div class="flex h-8 items-center justify-between px-0.5">
        <span class="text-sm">Author Shelves</span>
        <Switch bind:checked={shellConfig.showAuthors} onchange={saveShellConfig} />
      </div>
      <div class="flex h-8 items-center justify-between px-0.5">
        <span class="text-sm">Completed Shelf</span>
        <Switch bind:checked={shellConfig.showCompleted} onchange={saveShellConfig} />
      </div>
    </div>

    <div class="mt-2 flex flex-col gap-2">
      <div class="flex items-center justify-between">
        <h4 class="text-xs font-medium tracking-wide text-muted-foreground uppercase">Shelves</h4>
        <Button variant="ghost" class="p-0.5" onclick={openAddShelf}>
          <Plus class="size-4" />
        </Button>
      </div>
      {#if shelves.list.length === 0}
        <div class="flex h-12 items-center justify-center rounded-lg border text-sm text-muted-foreground">
          No Shelves
        </div>
      {:else}
        <ul class="max-h-[50vh] overflow-y-auto rounded-lg border" use:sort.container>
          {#each shelves.list as shelf, index (shelf.name)}
            {@const hidden = shellConfig.hiddenShelves.includes(shelf.name)}
            <li
              class={[
                'flex h-12 w-full items-center border-b px-2',
                sort.index === index ? 'scale-95 rounded-lg border opacity-60 transition' : 'last:border-none'
              ]}
            >
              <div class="flex items-center gap-2">
                <span
                  role="button"
                  tabindex="-1"
                  class="cursor-grab touch-none text-muted-foreground"
                  onpointerdown={e => sort.start(index, e)}
                >
                  <Menu class="size-4.5" />
                </span>
                <p class={['truncate text-sm', hidden && 'text-muted-foreground']}>
                  {shelf.name}
                </p>
              </div>
              <div class="ml-auto flex items-center gap-1">
                <span class="text-xs text-muted-foreground tabular-nums">
                  {shelf.bookIds.length}
                </span>
                <Button variant="ghost" class="size-6" onclick={() => setHidden(shelf.name, !hidden)}>
                  {#if hidden}
                    <EyeOff class="size-4" />
                  {:else}
                    <Eye class="size-4" />
                  {/if}
                </Button>
                <Button variant="ghost" class="size-6" onclick={() => openRename(shelf.name)}>
                  <Pencil class="size-4" />
                </Button>
                <Button variant="ghost" class="size-6" onclick={() => openRemove(shelf.name)}>
                  <Trash2 class="size-4" />
                </Button>
              </div>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  </div>
</Dialog>

<Dialog bind:open={renameDialogOpen} class="max-w-85 p-4 sm:max-w-85!" showCloseButton={false}>
  {#snippet title({ props })}
    <h3 {...props} class="mb-2 text-center text-base font-semibold">Rename Shelf</h3>
  {/snippet}
  <div>
    <input
      class="h-9 min-h-8 w-full rounded-xl border px-2"
      placeholder="Shelf name"
      bind:value={renameText}
      onkeydown={e => {
        if (e.key === 'Enter') saveRename()
      }}
    />
    <div class="mt-2 flex gap-2">
      <Button variant="outline" class="h-7 w-1/2" onclick={() => (renameDialogOpen = false)}>Cancel</Button>
      <Button class="h-7 w-1/2" disabled={!canRename} onclick={saveRename}>Save</Button>
    </div>
  </div>
</Dialog>

<Dialog bind:open={addDialogOpen} class="max-w-85 p-4 sm:max-w-85!" showCloseButton={false}>
  {#snippet title({ ...props })}
    <h3 {...props} class="mb-2 text-center text-base font-semibold">Add Shelf</h3>
  {/snippet}
  <div class="flex flex-col gap-2">
    <input
      class="h-9 min-h-8 w-full rounded-xl border px-2"
      placeholder="Shelf name"
      bind:value={newShelfName}
      onkeydown={e => {
        if (e.key === 'Enter') add()
      }}
    />
    <div class="flex gap-2">
      <Button
        variant="outline"
        class="h-7 w-1/2"
        onclick={() => {
          addDialogOpen = false
          newShelfName = ''
        }}
      >
        Cancel
      </Button>
      <Button class="h-7 w-1/2" disabled={newShelfName.trim() === ''} onclick={add}>Add</Button>
    </div>
  </div>
</Dialog>

<AlertDialog bind:open={removeDialogOpen} title="Delete Shelf" onConfirm={removeShelf}>
  {#snippet description()}
    <p class="mt-1 text-xs text-muted-foreground">
      Are you sure you want to delete "
      <span class="font-bold">{removeName}</span>
      "?
    </p>
  {/snippet}
</AlertDialog>

<Toast bind:this={toast} />
