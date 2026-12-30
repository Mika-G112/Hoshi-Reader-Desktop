<script lang="ts">
  import type { Snippet } from 'svelte'
  import ToggleInput from './ToggleInput.svelte'

  let {
    defaultChecked = false,
    checked = $bindable(defaultChecked),
    offLabel = 'OFF',
    onLabel = 'ON',
    onCheckedChange,
    ...rest
  }: {
    checked?: boolean
    defaultChecked?: boolean
    label?: string | Snippet
    offLabel?: string | Snippet
    onLabel?: string | Snippet
    sliderColor?: 'primary' | 'muted'
    equalWidth?: boolean
    disabled?: boolean
    class?: string
    'aria-label'?: string
    onCheckedChange?: (checked: boolean) => void
  } = $props()
</script>

<ToggleInput
  {...rest}
  options={[
    { value: 'off', label: offLabel },
    { value: 'on', label: onLabel }
  ]}
  value={checked ? 'on' : 'off'}
  onValueChange={next => {
    checked = next === 'on'
    onCheckedChange?.(checked)
  }}
/>
