<script lang="ts">
  import { Progress, type ProgressRootProps } from 'bits-ui'

  type Props = ProgressRootProps & {
    value: number
    class?: string
  }

  let { value, class: className, ...rest }: Props = $props()
</script>

<Progress.Root {...rest} {value} class={['relative h-1 w-full overflow-hidden rounded-xl bg-base-200', className]}>
  <div
    class="absolute h-full w-full -translate-x-full rounded-full bg-primary"
    style={`transform: translateX(${value}%)`}
  ></div>
</Progress.Root>
