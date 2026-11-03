import { useEffect, useState, type FormEvent } from 'react'
import { User } from 'lucide-react'
import { Modal } from '../../../../../../shared/ui/modal'
import { createRepairComment, getRepairComments } from '../../api/repairs'
import type { RepairComment, RepairTask } from '../../model/statistics-data'

type RepairDetailsModalProps = {
  commentTemplate?: string
  allowAssignedStart?: boolean
  isOpen: boolean
  onClose: () => void
  onCommentAdded: (repairId: string) => void
  onCompleteRepair?: (repair: RepairTask) => Promise<void>
  onTakeToWork?: (repair: RepairTask) => Promise<void>
  repair: RepairTask | null
  showStatusActions?: boolean
  showTakeToWork?: boolean
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="repair-details-modal__row">
      <span>{label}</span>
      <p>{value}</p>
    </div>
  )
}

function RepairCommentItem({ comment }: { comment: RepairComment }) {
  return (
    <div className="repair-details-modal__comment">
      <span className="repair-details-modal__avatar">
        <User aria-hidden="true" size={20} strokeWidth={2} />
      </span>
      <div className="repair-details-modal__comment-body">
        <p className="repair-details-modal__comment-meta">
          <strong>{comment.authorName}</strong>
          <span>{comment.timeLabel}</span>
        </p>
        <p className="repair-details-modal__comment-message">{comment.message}</p>
      </div>
    </div>
  )
}

export function RepairDetailsModal({
  commentTemplate = '',
  allowAssignedStart = false,
  isOpen,
  onClose,
  onCommentAdded,
  onCompleteRepair,
  onTakeToWork,
  repair,
  showStatusActions = false,
  showTakeToWork = false,
}: RepairDetailsModalProps) {
  const [comments, setComments] = useState<RepairComment[]>([])
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setLoading] = useState(false)
  const [isCompleting, setCompleting] = useState(false)
  const [isSubmitting, setSubmitting] = useState(false)
  const [isTakingToWork, setTakingToWork] = useState(false)

  useEffect(() => {
    if (!isOpen || !repair) {
      return
    }

    const timeoutId = window.setTimeout(() => {
      setError('')
      setMessage('')
      setLoading(true)
      void getRepairComments(repair.id)
        .then(setComments)
        .catch((loadError) => {
          setError(loadError instanceof Error ? loadError.message : 'Не удалось загрузить комментарии')
        })
        .finally(() => setLoading(false))
    }, 0)

    return () => window.clearTimeout(timeoutId)
  }, [isOpen, repair])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!repair || !message.trim()) {
      return
    }

    setError('')
    setSubmitting(true)

    try {
      const savedComment = await createRepairComment(repair.id, message)
      setComments((currentComments) => [...currentComments, savedComment])
      setMessage('')
      onCommentAdded(repair.id)
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Не удалось отправить комментарий')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleTakeToWork() {
    if (!repair || !onTakeToWork) {
      return
    }

    setError('')
    setTakingToWork(true)

    try {
      await onTakeToWork(repair)
    } catch (takeToWorkError) {
      setError(takeToWorkError instanceof Error ? takeToWorkError.message : 'Не удалось взять ремонт в работу')
    } finally {
      setTakingToWork(false)
    }
  }

  async function handleCompleteRepair() {
    if (!repair || !onCompleteRepair) {
      return
    }

    setError('')
    setCompleting(true)

    try {
      await onCompleteRepair(repair)
    } catch (completeError) {
      setError(completeError instanceof Error ? completeError.message : 'Не удалось завершить ремонт')
    } finally {
      setCompleting(false)
    }
  }

  if (!repair) {
    return null
  }

  return (
    <Modal className="repair-details-modal" isOpen={isOpen} onClose={onClose} title={repair.equipment}>
      <div className="repair-details-modal__body">
        <div className="repair-details-modal__main">
          <DetailRow label="Исполнитель:" value={repair.executorName ?? 'Не назначен'} />
          <DetailRow label="Срок выполнения:" value={repair.date} />
          <DetailRow label="Тип ремонта:" value={repair.repairType} />
          <DetailRow label="Причина / Описание:" value={repair.reason} />
          <DetailRow label="Влияние на систему:" value={repair.impact} />
        </div>

        {showStatusActions ? (
          <div className="repair-details-modal__actions">
            {showTakeToWork && (!repair.executorName || allowAssignedStart) && repair.status === 'planned' ? (
              <button className="repair-details-modal__action-button repair-details-modal__action-button--primary" disabled={isTakingToWork} onClick={handleTakeToWork} type="button">
                {isTakingToWork ? 'Берём в работу...' : 'В работу'}
              </button>
            ) : null}
            {repair.status === 'in-progress' ? (
              <button className="repair-details-modal__action-button repair-details-modal__action-button--success" disabled={isCompleting} onClick={handleCompleteRepair} type="button">
                {isCompleting ? 'Завершаем...' : 'Завершить'}
              </button>
            ) : null}
          </div>
        ) : null}

        <div className="repair-details-modal__divider" />
        <h3>Комментарии</h3>

        <section className="repair-details-modal__comments">
          {isLoading ? <p className="repair-details-modal__empty">Загружаем комментарии...</p> : null}
          {!isLoading && comments.length === 0 ? <p className="repair-details-modal__empty">Нет комментариев</p> : null}
          {!isLoading && comments.length > 0 ? (
            <div className="repair-details-modal__comments-list">
              {comments.map((comment) => (
                <RepairCommentItem comment={comment} key={comment.id} />
              ))}
            </div>
          ) : null}

          <form className="repair-details-modal__form" onSubmit={handleSubmit}>
            {commentTemplate.trim() ? (
              <button
                className="repair-details-modal__template-button"
                onClick={() => setMessage((currentMessage) => currentMessage ? `${currentMessage}\n${commentTemplate}` : commentTemplate)}
                type="button"
              >
                Вставить шаблон
              </button>
            ) : null}
            <input
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Оставьте комментарий"
              value={message}
            />
            <button disabled={isSubmitting || !message.trim()} type="submit">
              {isSubmitting ? 'Отправка...' : 'Отправить'}
            </button>
          </form>
        </section>

        {error ? <p className="repair-details-modal__error">{error}</p> : null}
      </div>
    </Modal>
  )
}
