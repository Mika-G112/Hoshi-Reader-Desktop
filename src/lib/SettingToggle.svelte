<script lang="ts">
  import Switch from './components/Switch.svelte'
  import SettingRow from './SettingRow.svelte'

  let {
    label,
    checked = $bindable(),
    compact = false,
    onchange
  }: {
    label: string
    checked: boolean
    compact?: boolean
    onchange: () => void
  } = $props()
</script>

<SettingRow {label} {compact}>
  <Switch bind:checked onCheckedChange={() => onchange()} />
</SettingRow>
