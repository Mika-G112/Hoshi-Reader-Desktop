<script lang="ts">
  import Switch from './components/Switch.svelte'
  import SwitchInput from './components/SwitchInput.svelte'
  import SettingRow from './SettingRow.svelte'

  let {
    label,
    checked = $bindable(),
    compact = false,
    variant = 'switchInput',
    onchange
  }: {
    label: string
    checked: boolean
    compact?: boolean
    variant?: 'switch' | 'switchInput'
    onchange: () => void
  } = $props()
</script>

{#if variant === 'switchInput'}
  <SettingRow {label} {compact}>
    <SwitchInput
      label={compact ? label : undefined}
      sliderColor={compact ? 'muted' : 'primary'}
      bind:checked
      onCheckedChange={onchange}
    />
  </SettingRow>
{:else if variant === 'switch'}
  <SettingRow {label}>
    <Switch bind:checked {onchange} />
  </SettingRow>
{/if}
