import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Modal } from '../../../shared/ui/modal'

export function ProfileAvatar({
  url,
  onApply,
  onClose,
  onError,
}: {
  url: string
  onApply: (url: string) => void
  onClose: () => void
  onError: () => void
}) {
  const image = useRef<HTMLImageElement>(null)
  const editor = useRef<HTMLDivElement>(null)
  const drag = useRef<{
    x: number
    y: number
    left: number
    top: number
  } | null>(null)
  const [size, setSize] = useState({ width: 1, height: 1 })
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [ready, setReady] = useState(false)
  const scale = Math.max(240 / size.width, 240 / size.height) * zoom
  const width = size.width * scale
  const height = size.height * scale
  const x = Math.max(-(width - 240) / 2, Math.min((width - 240) / 2, offset.x))
  const y = Math.max(
    -(height - 240) / 2,
    Math.min((height - 240) / 2, offset.y),
  )
  useEffect(() => () => URL.revokeObjectURL(url), [url])
  useEffect(() => {
    const panel = editor.current?.closest<HTMLElement>('.modal-panel')
    const previous = document.activeElement as HTMLElement | null
    if (!panel) return
    panel.setAttribute('role', 'dialog')
    panel.setAttribute('aria-modal', 'true')
    panel.querySelector<HTMLButtonElement>('button')?.focus()
    const trap = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return
      const controls = [
        ...panel.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled)',
        ),
      ].filter((element) => element.getClientRects().length)
      const first = controls[0],
        last = controls.at(-1)
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last?.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first?.focus()
      }
    }
    panel.addEventListener('keydown', trap)
    return () => {
      panel.removeEventListener('keydown', trap)
      previous?.focus()
    }
  }, [])
  function move(event: PointerEvent<HTMLDivElement>) {
    if (!drag.current) return
    setOffset({
      x: drag.current.left + event.clientX - drag.current.x,
      y: drag.current.top + event.clientY - drag.current.y,
    })
  }
  function apply() {
    if (!image.current || !ready) return
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 512
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(
      image.current,
      ((width - 240) / 2 - x) / scale,
      ((height - 240) / 2 - y) / scale,
      240 / scale,
      240 / scale,
      0,
      0,
      512,
      512,
    )
    onApply(canvas.toDataURL('image/jpeg', 0.86))
    onClose()
  }
  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Настроить фотографию"
      className="pc-avatar-modal"
    >
      <div className="pc-avatar-editor" ref={editor}>
        <p>Переместите фотографию, чтобы лицо оказалось в центре.</p>
        <div
          className="pc-crop"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            drag.current = { x: e.clientX, y: e.clientY, left: x, top: y }
          }}
          onPointerMove={move}
          onPointerUp={() => {
            drag.current = null
          }}
          onPointerCancel={() => {
            drag.current = null
          }}
        >
          <img
            ref={image}
            src={url}
            alt="Предпросмотр фотографии"
            draggable={false}
            onLoad={(e) => {
              setSize({
                width: e.currentTarget.naturalWidth,
                height: e.currentTarget.naturalHeight,
              })
              setReady(true)
            }}
            onError={() => {
              onError()
              onClose()
            }}
            style={{
              width,
              height,
              transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`,
            }}
          />
        </div>
        <label className="pc-field">
          Масштаб
          <input
            type="range"
            min="1"
            max="2.4"
            step="0.05"
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
          />
        </label>
        <div className="pc-actions" aria-label="Перемещение фотографии">
          {[
            { label: 'Сдвинуть влево', x: -10, y: 0 },
            { label: 'Сдвинуть вправо', x: 10, y: 0 },
            { label: 'Сдвинуть вверх', x: 0, y: -10 },
            { label: 'Сдвинуть вниз', x: 0, y: 10 },
          ].map((move) => (
            <button
              type="button"
              className="pc-button"
              key={move.label}
              onClick={() => setOffset({ x: x + move.x, y: y + move.y })}
            >
              {move.label}
            </button>
          ))}
        </div>
        <div className="pc-actions">
          <button type="button" className="pc-button" onClick={onClose}>
            Отмена
          </button>
          <button
            type="button"
            className="pc-button pc-button-primary"
            disabled={!ready}
            onClick={apply}
          >
            Применить фотографию
          </button>
        </div>
      </div>
    </Modal>
  )
}
