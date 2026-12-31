import { untrack } from 'svelte'

// Startup checks finish independently. Only the visible prompt should own focus and Escape.
const queue = $state<symbol[]>([])

export function hasGlobalDialog() {
  return queue.length > 0
}

export function globalDialog(requested: () => boolean) {
  const id = Symbol()
  const pending = $derived(requested())
  $effect(() => {
    if (!pending) return
    untrack(() => queue.push(id))
    return () => {
      queue.splice(queue.indexOf(id), 1)
    }
  })

  return () => queue[0] === id
}
