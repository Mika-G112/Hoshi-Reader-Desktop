<script lang="ts">
  import { Switch, useId, type WithoutChildrenOrChild } from 'bits-ui'

  let {
    id = useId(),
    checked = $bindable(false),
    ref = $bindable(null),
    ...restProps
  }: WithoutChildrenOrChild<Switch.RootProps> = $props()
</script>

<Switch.Root
  bind:checked
  bind:ref
  {id}
  {...restProps}
  class="
		group inline-flex h-4.5 w-8 shrink-0
		cursor-pointer items-center rounded-full
		bg-muted p-0.5
		transition-colors duration-200 ease-in-out
		data-[state=checked]:bg-primary
		focus-visible:outline-none
		focus-visible:ring-2
		focus-visible:ring-primary
		focus-visible:ring-offset-2
		disabled:cursor-not-allowed
		disabled:opacity-50
	"
>
  <Switch.Thumb
    class="
			pointer-events-none block size-3.5
			shrink-0 rounded-full bg-background
			shadow-sm ring-0
			transition-transform duration-200
			ease-in-out
			data-[state=unchecked]:translate-x-0
			data-[state=checked]:translate-x-3.5
		"
  />
</Switch.Root>
