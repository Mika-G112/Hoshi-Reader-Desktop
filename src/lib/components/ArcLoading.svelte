<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  let { class: className, ...rest }: HTMLAttributes<HTMLDivElement> = $props()
</script>

<div {...rest} class={['arc rounded-full border-[2.5px] border-current/10 border-t-current', className]}></div>

<style>
  .arc {
    animation: arc-spin var(--duration, 1s) linear infinite;
  }

  @keyframes arc-spin {
    to {
      transform: rotate(360deg);
    }
  }
</style>
