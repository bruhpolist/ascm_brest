import { useEffect, useState, type FormEvent } from 'react'
import { User } from 'lucide-react'
import { Modal } from '../../../../shared/ui/modal'
import { createRepairComment, getRepairComments } from '../../api/repairs'
import type { RepairComment, RepairTask } from '../../model/statistics-data'

type RepairDetailsModalProps = {
  commentTemplate?: string
  isOpen: boolean
  onClose: () => void
  onCommentAdded: (repairId: string) => void
  repair: RepairTask | null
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

export function RepairDetailsModal({ commentTemplate = '', isOpen, onClose, onCommentAdded, repair }: RepairDetailsModalProps) {
  const [comments, setComments] = useState<RepairComment[]>([])
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setLoading] = useState(false)
  const [isSubmitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen || !repair) {
      return
    }

    setError('')
    setMessage('')
    setLoading(true)
    void getRepairComments(repair.id)
      .then(setComments)
      .catch((loadError) => {
        setError(loadError instanceof Error ? loadError.message : 'Не удалось загрузить комментарии')
      })
      .finally(() => setLoading(false))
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
