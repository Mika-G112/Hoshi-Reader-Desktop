export function ignoreRightButton(event: PointerEvent) {
  if (event.button !== 2) return

  event.preventDefault()
  event.stopPropagation()
}

export function ignoreContextMenu(event: MouseEvent) {
  event.preventDefault()
  event.stopPropagation()
}
