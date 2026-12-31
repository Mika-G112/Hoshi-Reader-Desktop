<script lang="ts">
  import { getVersion } from '@tauri-apps/api/app'
  import { invoke } from '@tauri-apps/api/core'
  import { ExternalLink } from '@lucide/svelte'
  import { aboutLicenses } from './aboutLicenses'
  import SettingsSection from './SettingsSection.svelte'
  import SettingRow from './SettingRow.svelte'
  import Button from './components/Button.svelte'
  import ArcLoading from './components/ArcLoading.svelte'
  import artwork from '../../src-tauri/icons/icon.png'

  let version = $state('')
  getVersion().then(value => (version = value))

  let update = $state<'idle' | 'checking' | 'current' | 'installing' | 'error'>('idle')
  let updateVersion = $state<string | null>(null)

  function openLink(url: string) {
    invoke('open_external', { url })
  }

  async function checkUpdate() {
    update = 'checking'
    try {
      updateVersion = await invoke<string | null>('check_update')
      update = updateVersion ? 'idle' : 'current'
    } catch {
      update = 'error'
    }
  }

  async function installUpdate() {
    update = 'installing'
    try {
      await invoke('install_update')
    } catch {
      update = 'error'
    }
  }
</script>

<div class="overflow-hidden rounded-lg">
  <img
    src={artwork}
    alt=""
    draggable="false"
    class="h-44 w-full [mask-image:linear-gradient(to_bottom,black_30%,transparent)] object-cover object-[center_66%]"
  />
  <div class="card-body -mt-6">
    <div class="mb-2">
      <h2 class="text-2xl font-semibold">Hoshi Reader Desktop</h2>
      <p class="text-sm text-muted-foreground select-text">Version {version}</p>
    </div>
    <div class="flex flex-col gap-1">
      <SettingRow label="Updates">
        {#if updateVersion}
          <Button class="h-8 px-2 text-sm" disabled={update === 'installing'} onclick={installUpdate}>
            {update === 'installing' ? 'Installing…' : `Install ${updateVersion}`}
          </Button>
        {:else}
          <div class="flex items-center gap-3">
            {#if update === 'current'}
              <span class="text-sm text-muted-foreground">Up to date</span>{/if}
            {#if update === 'error'}
              <span class="text-sm text-destructive">Update failed</span>{/if}
            <Button
              variant="outline"
              class="h-8 px-2 text-sm font-medium"
              disabled={update === 'checking'}
              onclick={checkUpdate}
            >
              {#if update === 'checking'}
                <ArcLoading class="size-4" />
              {:else}
                Check for Updates
              {/if}
            </Button>
          </div>
        {/if}
      </SettingRow>
      <SettingRow label="GitHub">
        <Button
          variant="ghost"
          class="h-8 px-2 text-sm"
          onclick={() => openLink('https://github.com/Mika-G112/Hoshi-Reader-Desktop')}
        >
          <ExternalLink class="size-4 text-muted-foreground" />
        </Button>
      </SettingRow>
    </div>
  </div>
</div>

<details class="group rounded-lg border">
  <summary
    class="flex cursor-pointer list-none items-center justify-between gap-4 p-4 text-base font-semibold [&::-webkit-details-marker]:hidden"
  >
    <span>Dependencies and Attribution</span>
    <span class="text-xs font-normal text-muted-foreground group-open:hidden">Show</span>
    <span class="hidden text-xs font-normal text-muted-foreground group-open:inline">Hide</span>
  </summary>
  <div class="flex flex-col gap-6 px-6 pb-6">
    {#each aboutLicenses as section (section.title)}
      <SettingsSection title={section.title} compact>
        {#each section.entries as entry (entry.name)}
          {#if entry.text}
            <details class="py-1">
              <summary class="cursor-pointer list-none text-sm [&::-webkit-details-marker]:hidden">
                {entry.name}<span class="float-right text-xs text-muted-foreground">{entry.license}</span>
              </summary>
              <div class="flex flex-col gap-2 pt-3">
                <button class="link self-start text-xs" onclick={() => openLink(entry.url)}>GitHub</button>
                <p class="text-xs whitespace-pre-wrap text-muted-foreground">{entry.text}</p>
              </div>
            </details>
          {:else}
            <button
              class="flex items-center justify-between gap-3 py-1 text-left text-sm"
              onclick={() => openLink(entry.url)}
            >
              <span>{entry.name}</span>
              <span class="shrink-0 text-xs text-muted-foreground">{entry.license}</span>
            </button>
          {/if}
        {/each}
      </SettingsSection>
    {/each}
  </div>
</details>
