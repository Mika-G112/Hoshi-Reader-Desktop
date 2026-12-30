<script lang="ts">
  import NumberInput from './components/NumberInput.svelte'
  import SliderInput from './components/SliderInput.svelte'
  import SettingRow from './SettingRow.svelte'

  let {
    label,
    value = $bindable(),
    formatValue,
    min,
    max,
    step,
    compact = false,
    onchange,
    onrelease
  }: {
    label: string
    value: number
    formatValue?: (value: number) => string
    min: number
    max: number
    step: number
    compact?: boolean
    onchange: (value: number) => void
    onrelease?: () => void
  } = $props()
</script>

{#if compact}
  <SliderInput
    {label}
    {min}
    {max}
    {step}
    bind:value
    {formatValue}
    onValueChange={onchange}
    onRelease={onrelease}
  />
{:else}
  <SettingRow {label}>
    <NumberInput aria-label={label} {min} {max} {step} bind:value {formatValue} onValueChange={onchange} />
  </SettingRow>
{/if}
