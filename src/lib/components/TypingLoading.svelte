<script lang="ts">
  import type { SvelteHTMLElements } from 'svelte/elements'

  let {
    class: className,
    dots = 3,
    ...rest
  }: SvelteHTMLElements['span'] & {
    dots?: number
  } = $props()
</script>

<span role="status" class={['inline-flex items-center gap-[12%]', className]} {...rest}>
  {#each Array.from({ length: dots }) as _, index}
    <span
      aria-hidden="true"
      class="dot inline-block aspect-square grow rounded-full bg-current"
      style:animation-delay="calc(var(--delay, 160ms) * {index})"
    ></span>
  {/each}

  <span class="sr-only">Loading</span>
</span>

<style>
  .dot {
    animation: typing var(--duration, 1s) infinite;
  }

  @keyframes typing {
    0%,
    100% {
      transform: translateY(0);
      opacity: 0.5;
    }

    50% {
      transform: translateY(-50%);
      opacity: 1;
    }
  }
</style>
