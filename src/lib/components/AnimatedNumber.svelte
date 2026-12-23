<script lang="ts">
  import { untrack } from 'svelte'

  let {
    value,
    class: className
  }: {
    value: number
    class?: string
  } = $props()

  let items = $state([{ id: 0, value: untrack(() => value) }])

  $effect(() => {
    const next = value
    untrack(() => {
      const current = items[items.length - 1]
      if (current.value === next) return
      items = [current, { id: current.id + 1, value: next }]
    })
  })
</script>

<span class={['relative inline-grid overflow-hidden text-sm tabular-nums', className]}>
  {#each items as item, index (item.id)}
    <span
      class="col-start-1 row-start-1"
      class:enter={index === items.length - 1 && item.id !== 0}
      class:exit={index !== items.length - 1}
      aria-hidden={index !== items.length - 1}
      onanimationend={() => {
        if (item.id !== items[items.length - 1].id) {
          items = items.filter(({ id }) => id !== item.id)
        }
      }}
    >
      {item.value}
    </span>
  {/each}
</span>

<style>
  .enter {
    animation: enter 250ms cubic-bezier(0.2, 0.8, 0.4, 1) both;
  }

  .exit {
    animation: exit 250ms cubic-bezier(0.2, 0.8, 0.4, 1) both;
  }

  @keyframes enter {
    from {
      transform: translateY(100%);
      opacity: 0;
    }
    to {
      transform: translateY(0);
      opacity: 1;
    }
  }

  @keyframes exit {
    from {
      transform: translateY(0);
      opacity: 1;
    }
    to {
      transform: translateY(-100%);
      opacity: 0;
    }
  }
</style>
