import { FileSpreadsheet, FileText } from 'lucide-react'
import { Modal } from './modal'

export type ExportFormat = 'csv' | 'excel'

type ExportFormatModalProps = {
  description?: string
  isOpen: boolean
  onClose: () => void
  onSelect: (format: ExportFormat) => void
  title?: string
}

const formatOptions: Array<{
  description: string
  format: ExportFormat
  icon: typeof FileText
  label: string
}> = [
  {
    description: 'Подходит для быстрой выгрузки и открытия в редакторах таблиц.',
    format: 'csv',
    icon: FileText,
    label: 'CSV',
  },
  {
    description: 'Табличный файл для Excel с сохранением структуры колонок.',
    format: 'excel',
    icon: FileSpreadsheet,
    label: 'Excel',
  },
]

export function ExportFormatModal({
  description = 'Выберите формат файла для скачивания.',
  isOpen,
  onClose,
  onSelect,
  title = 'Экспорт данных',
}: ExportFormatModalProps) {
  return (
    <Modal className="w-full max-w-[480px]" isOpen={isOpen} onClose={onClose} title={title}>
      <div className="grid gap-4 p-5 pt-0">
        <p className="m-0 text-[14px] leading-5 text-[#6b7280]">{description}</p>

        <div className="grid gap-3">
          {formatOptions.map((option) => {
            const Icon = option.icon

            return (
              <button
                className="grid cursor-pointer grid-cols-[40px_minmax(0,1fr)] items-center gap-3 rounded-lg border border-[#d8e0ea] bg-white p-4 text-left transition hover:border-[#111827] hover:bg-[#f8fafc]"
                key={option.format}
                onClick={() => onSelect(option.format)}
                type="button"
              >
                <span className="grid h-10 w-10 place-items-center rounded-md bg-[#f3f4f6] text-[#111827]">
                  <Icon aria-hidden="true" size={18} strokeWidth={2} />
                </span>
                <span className="grid gap-1">
                  <strong className="text-[15px] font-semibold leading-5 text-[#111827]">{option.label}</strong>
                  <span className="text-[13px] leading-5 text-[#6b7280]">{option.description}</span>
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </Modal>
  )
}
