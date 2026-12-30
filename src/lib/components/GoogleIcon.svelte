<script lang="ts">
  let {
    size = 16,
    variant = 'default',
    class: className
  }: {
    size?: number
    class?: string
    variant?: 'default' | 'drive'
  } = $props()
</script>

{#if variant === 'default'}
  <svg class={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 262" width={size} height={size}>
    <path
      fill="#4285f4"
      d="M255.878 133.451c0-10.734-.871-18.567-2.756-26.69H130.55v48.448h71.947c-1.45 12.04-9.283 30.172-26.69 42.356l-.244 1.622l38.755 30.023l2.685.268c24.659-22.774 38.875-56.282 38.875-96.027"
    /><path
      fill="#34a853"
      d="M130.55 261.1c35.248 0 64.839-11.605 86.453-31.622l-41.196-31.913c-11.024 7.688-25.82 13.055-45.257 13.055c-34.523 0-63.824-22.773-74.269-54.25l-1.531.13l-40.298 31.187l-.527 1.465C35.393 231.798 79.49 261.1 130.55 261.1"
    /><path
      fill="#fbbc05"
      d="M56.281 156.37c-2.756-8.123-4.351-16.827-4.351-25.82c0-8.994 1.595-17.697 4.206-25.82l-.073-1.73L15.26 71.312l-1.335.635C5.077 89.644 0 109.517 0 130.55s5.077 40.905 13.925 58.602z"
    /><path
      fill="#eb4335"
      d="M130.55 50.479c24.514 0 41.05 10.589 50.479 19.438l36.844-35.974C195.245 12.91 165.798 0 130.55 0C79.49 0 35.393 29.301 13.925 71.947l42.211 32.783c10.59-31.477 39.891-54.251 74.414-54.251"
    />
  </svg>
{:else if variant === 'drive'}
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 238" width={size} height={size}>
    <defs>
      <linearGradient id="yesicon-logos-google-drive-SVGjzk6ueva" x1="86.924%" x2="7.63%" y1="94.294%" y2="45.952%">
        <stop offset="9%" stop-color="#ffe921" /><stop offset="100%" stop-color="#fec700" />
      </linearGradient><linearGradient
        id="yesicon-logos-google-drive-SVGb0f7AcFJ"
        x1="99.538%"
        x2="23.437%"
        y1="93.901%"
        y2="54.033%"
      >
        <stop offset="15%" stop-color="#a9a8ff" /><stop offset="33%" stop-color="#6d97ff" /><stop
          offset="48%"
          stop-color="#3186ff"
        />
      </linearGradient><linearGradient
        id="yesicon-logos-google-drive-SVGxMwz6dYk"
        x1="87.128%"
        x2="-.639%"
        y1="51.518%"
        y2="93.078%"
      >
        <stop offset="55%" stop-color="#0ebc5f" /><stop offset="85%" stop-color="#78c9ff" />
      </linearGradient><path
        id="yesicon-logos-google-drive-SVGAiIt3btS"
        d="M77.303 29.27c22.531-39.026 78.863-39.027 101.394 0l69.373 120.158c22.531 39.027-5.633 87.81-50.698 87.81H58.628c-45.065 0-73.23-48.783-50.698-87.81z"
      />
    </defs><mask id="yesicon-logos-google-drive-SVG6FLXsceq" fill="#fff">
      <use href="#yesicon-logos-google-drive-SVGAiIt3btS" />
    </mask><g mask="url(#yesicon-logos-google-drive-SVG6FLXsceq)">
      <path
        fill="url(#yesicon-logos-google-drive-SVGjzk6ueva)"
        d="M341.719 295.937H200.166l-29.293-50.735l70.777-122.589z"
        transform="translate(-42.87 -58.67)"
      /><path
        fill="url(#yesicon-logos-google-drive-SVGb0f7AcFJ)"
        d="m0 295.916l100.069-173.325v.003l-29.282 50.723h58.57l70.783 122.596l-200.138.001z"
        transform="translate(-42.87 -58.67)"
      /><path
        fill="url(#yesicon-logos-google-drive-SVGxMwz6dYk)"
        d="m170.881 0l70.781 122.6l-29.286 50.726H70.812z"
        transform="translate(-42.87 -58.67)"
      />
    </g>
  </svg>
{/if}
