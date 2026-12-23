<script lang="ts">
  import { BookmarkIcon, ChevronRight, ListCheck, Move, type LucideIcon } from '@lucide/svelte'
  import type { Snippet } from 'svelte'
  import { ContextMenu, ContextMenuGroup, ContextMenuItem, ContextMenuSub } from './components/contextmenu'
  import Button from './components/Button.svelte'

  type MenuItem = {
    id: string
    text: string
    icon?: LucideIcon
    enabled?: boolean
    action: () => void
  }

  type Props = {
    children: Snippet<[{ props: Record<string, unknown> }]>
    items: MenuItem[]
    moveItems: MenuItem[]
    onSelectBook?: () => void
    getMarkItems: () => Promise<MenuItem[]>
    onNewShelf: () => void
    batch?: boolean
    open?: boolean
  }

  let {
    children,
    items,
    moveItems,
    getMarkItems,
    onNewShelf,
    onSelectBook,
    batch = false,
    open = $bindable(false)
  }: Props = $props()
</script>

<ContextMenu bind:open class="w-45">
  {#snippet trigger({ props })}
    {@render children({ props })}
  {/snippet}
  <ContextMenuGroup>
    {#if !batch && onSelectBook}
      <ContextMenuItem onSelect={onSelectBook}>
        <ListCheck class="mr-2 size-4" />
        Select
      </ContextMenuItem>
    {/if}
    <ContextMenuSub class="w-40">
      {#snippet trigger({ props })}
        <Button {...props} variant="glass" class="h-7 w-full justify-start px-2 text-sm">
          <Move class="mr-2 size-4" />
          Move to
          <ChevronRight class="ml-auto size-4" />
        </Button>
      {/snippet}
      {#each moveItems as item (item.id)}
        <ContextMenuItem onSelect={item.action}>{item.text}</ContextMenuItem>
      {/each}
      {#if moveItems}
        <div class="my-1 h-px w-full bg-muted-foreground-glass"></div>
      {/if}
      <ContextMenuItem onSelect={onNewShelf}>New Shelf…</ContextMenuItem>
    </ContextMenuSub>
    <ContextMenuSub class="w-40">
      {#snippet trigger({ props })}
        <Button {...props} variant="glass" class="h-7 w-full justify-start px-2 text-sm">
          <BookmarkIcon class="mr-2 size-4" />
          {batch ? 'Mark as' : 'Mark'}
          <ChevronRight class="ml-auto size-4" />
        </Button>
      {/snippet}
      {#await getMarkItems() then items}
        {#each items as item (item.id)}
          <ContextMenuItem
            onSelect={item.action}
            disabled={item.enabled === false}
            class="data-disabled:pointer-events-none data-disabled:opacity-50"
          >
            {item.text}
          </ContextMenuItem>
        {/each}
      {/await}
    </ContextMenuSub>
    {#each items as { id, icon: Icon, text, action } (id)}
      <ContextMenuItem onSelect={action}>
        {#if Icon}
          <Icon class="mr-2 size-4" />
        {/if}
        {text}
      </ContextMenuItem>
    {/each}
  </ContextMenuGroup>
</ContextMenu>
