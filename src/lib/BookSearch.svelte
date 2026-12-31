<script lang="ts">
  import { invoke } from '@tauri-apps/api/core'
  import { Search, X } from '@lucide/svelte'
  import type { BookSearchResult } from './types'
  import Button from './components/Button.svelte'
  import ArcLoading from './components/ArcLoading.svelte'

  let {
    id,
    positionLabel,
    onJump
  }: {
    id: string
    positionLabel: (character: number) => string
    onJump: (result: BookSearchResult) => void
  } = $props()

  let input = $state('')
  let query = $state('')
  let results = $state<BookSearchResult[] | null>(null)
  let error = $state('')
  let searchInput: HTMLInputElement

  export function focus() {
    searchInput.focus()
    searchInput.select()
  }

  $effect(() => {
    const currentQuery = query
    results = null
    error = ''
    if (!currentQuery) return
    let cancelled = false
    invoke<BookSearchResult[]>('search_book', { id, query: currentQuery })
      .then(found => {
        if (!cancelled) results = found
      })
      .catch(e => {
        if (!cancelled) error = String(e)
      })
    return () => {
      cancelled = true
    }
  })
</script>

<form
  class="flex border-b border-muted-foreground-glass p-1.5"
  onsubmit={e => {
    e.preventDefault()
    query = input.trim()
  }}
>
  <Button class="mr-1 size-6 text-muted-foreground hover:text-foreground" variant="glass" title="Search">
    <Search class="size-4" />
  </Button>
  <input
    class="flex-1 text-sm"
    placeholder="Search book"
    bind:value={input}
    bind:this={searchInput}
    oninput={e => {
      if (!e.currentTarget.value) query = ''
    }}
  />
  {#if input}
    <Button
      class="mr-1 size-6 text-muted-foreground hover:text-foreground"
      variant="glass"
      title="Search"
      onclick={() => {
        input = ''
        query = ''
      }}
    >
      <X class="size-4" />
    </Button>
  {/if}
</form>

{#if query}
  <div class="min-h-0 flex-1 scroll-fade-y overflow-y-auto [--fade-size:1rem]">
    {#if error}
      <p class="px-4 py-3 text-sm text-destructive select-text">{error}</p>
    {:else if results === null}
      <div class="flex justify-center p-6">
        <ArcLoading class="size-4" />
      </div>
    {:else if results.length === 0}
      <p class="px-4 py-6 text-center text-sm text-muted-foreground">No Results for “{query}”</p>
    {:else}
      <ul class="my-1.5 flex flex-col gap-0.5">
        {#each results as result, i (i)}
          <li class="px-1.5">
            <Button
              variant="glass"
              class="flex w-full flex-col items-start px-2 py-1.5 text-left"
              onclick={() => onJump(result)}
            >
              <span class="text-sm">
                {result.prefix}
                <span class="bg-primary text-primary-foreground">{result.matched}</span>
                {result.suffix}
              </span>
              <span class="mt-0.5 flex w-full justify-between gap-2 text-xs text-muted-foreground">
                <span class="truncate">{result.chapter}</span>
                <span>{positionLabel(result.character)}</span>
              </span>
            </Button>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
{/if}
