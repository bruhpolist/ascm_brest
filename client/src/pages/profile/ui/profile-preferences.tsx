import type { RoleName } from '../../../entities/role/model/roles'
import type { WorkspaceSettings } from '../../../shared/api/profile-settings'
import { CustomSelect } from '../../../shared/ui/custom-select'
import {
  notificationRolePresets,
  type NotificationSettings,
} from '../model/notification-settings'
import type { useProfileForm } from '../model/use-profile-form'
import {
  ProfileFormFooter,
  ProfileLoadState,
  ProfileSection,
  ProfileToggle,
} from './profile-controls'

const priorities = ['Критичная', 'Высокая', 'Средняя', 'Низкая']
type Form<T extends object> = ReturnType<typeof useProfileForm<T>>
export function ProfileNotifications({
  form,
  role,
}: {
  form: Form<NotificationSettings>
  role: string
}) {
  const n = form.value
  const enabled = n.enabled && n.channelInApp
  return (
    <form
      className="pc-stack"
      onSubmit={(e) => {
        e.preventDefault()
        void form.save()
      }}
    >
      <ProfileLoadState
        loading={form.loading}
        error={form.loadError}
        retry={form.load}
      />
      <fieldset
        disabled={form.loading || Boolean(form.loadError) || form.saving}
        className="pc-stack"
      >
        <ProfileSection
          title="Уведомления в приложении"
          description="Выберите события, которые будут появляться в центре уведомлений и вашей ленте."
        >
          <ProfileToggle
            label="Получать уведомления"
            description="Отключение не удаляет уже полученные события."
            checked={enabled}
            onChange={(value) =>
              form.update({ enabled: value, channelInApp: value })
            }
          />
          {!enabled ? (
            <p className="pc-notice">
              Новые уведомления отключены. Ваши настройки ниже сохранятся.
            </p>
          ) : null}
          <details className="pc-details">
            <summary>Быстрая настройка по моей роли</summary>
            <p>
              Рекомендуемый набор событий для роли «{role}». Права доступа и
              подписки на объекты не изменятся.
            </p>
            <button
              type="button"
              className="pc-button"
              onClick={() => {
                const preset =
                  notificationRolePresets[role as RoleName] ??
                  notificationRolePresets['Не определено']
                form.update({
                  ...preset.settings,
                  subscribedAlarmIds: n.subscribedAlarmIds,
                  notifyAuditDeviceActions: n.notifyAuditDeviceActions,
                  subscribedDeviceIds: n.subscribedDeviceIds,
                  enabled: n.enabled,
                  channelInApp: n.channelInApp,
                  quietHoursEnabled: n.quietHoursEnabled,
                  quietHoursStart: n.quietHoursStart,
                  quietHoursEnd: n.quietHoursEnd,
                })
              }}
            >
              Подставить рекомендуемые события
            </button>
            <p className="pc-muted">
              После применения нажмите «Сохранить изменения».
            </p>
          </details>
        </ProfileSection>
        <fieldset disabled={!enabled} className="pc-stack">
          <ProfileSection title="Какие события получать">
            <div className="pc-settings-group">
              <h3>Аварии</h3>
              <ProfileToggle
                label="Новые аварии"
                checked={n.notifyNewAlarms}
                onChange={(v) => form.update({ notifyNewAlarms: v })}
              />
              <ProfileToggle
                label="Изменения аварий"
                description="Обновления статуса, приоритета и истории."
                checked={n.notifyAlarmUpdates}
                onChange={(v) => form.update({ notifyAlarmUpdates: v })}
              />
              <fieldset className="pc-stack">
                <legend>Приоритеты аварий</legend>
                <div className="pc-chips">
                  {priorities.map((priority) => (
                    <button
                      key={priority}
                      type="button"
                      aria-pressed={n.alarmPriorities.includes(priority)}
                      onClick={() => {
                        const next = n.alarmPriorities.includes(priority)
                          ? n.alarmPriorities.filter((p) => p !== priority)
                          : [...n.alarmPriorities, priority]
                        if (next.length) form.update({ alarmPriorities: next })
                      }}
                    >
                      {priority}
                    </button>
                  ))}
                </div>
                <p className="pc-muted">
                  Выберите хотя бы один приоритет. Эти фильтры не меняют список
                  аварий.
                </p>
              </fieldset>
            </div>
            <div className="pc-settings-group">
              <h3>Ремонты</h3>
              <ProfileToggle
                label="Назначение ремонта"
                description="Когда вас назначают исполнителем."
                checked={n.notifyAssignedRepairs}
                onChange={(v) => form.update({ notifyAssignedRepairs: v })}
              />
              <ProfileToggle
                label="Комментарии к ремонтам"
                checked={n.notifyRepairComments}
                onChange={(v) => form.update({ notifyRepairComments: v })}
              />
              <ProfileToggle
                label="Изменение статуса ремонта"
                checked={n.notifyRepairStatusChanges}
                onChange={(v) => form.update({ notifyRepairStatusChanges: v })}
              />
            </div>
          </ProfileSection>
          <ProfileSection
            title="Тихий период"
            description="Время Минска. В указанный период система не создаёт новые уведомления по настроенным событиям. Это не режим отложенной доставки."
          >
            <ProfileToggle
              label="Включить тихий период"
              checked={n.quietHoursEnabled}
              onChange={(v) => form.update({ quietHoursEnabled: v })}
            />
            <fieldset disabled={!n.quietHoursEnabled} className="pc-fields">
              <label className="pc-field">
                Начало
                <input
                  required
                  type="time"
                  value={n.quietHoursStart}
                  onChange={(e) =>
                    form.update({ quietHoursStart: e.target.value })
                  }
                />
              </label>
              <label className="pc-field">
                Окончание
                <input
                  required
                  type="time"
                  value={n.quietHoursEnd}
                  onChange={(e) =>
                    form.update({ quietHoursEnd: e.target.value })
                  }
                />
              </label>
            </fieldset>
            {n.quietHoursEnabled && n.quietHoursStart === n.quietHoursEnd ? (
              <p className="pc-notice">
                Начало и окончание совпадают. Укажите разные значения для тихого
                периода.
              </p>
            ) : null}
          </ProfileSection>
        </fieldset>
      </fieldset>
      <ProfileFormFooter form={form} />
    </form>
  )
}

export function ProfileWorkspace({ form }: { form: Form<WorkspaceSettings> }) {
  const s = form.value
  return (
    <form
      className="pc-stack"
      onSubmit={(e) => {
        e.preventDefault()
        void form.save()
      }}
    >
      <ProfileLoadState
        loading={form.loading}
        error={form.loadError}
        retry={form.load}
      />
      <fieldset
        disabled={form.loading || Boolean(form.loadError) || form.saving}
        className="pc-stack"
      >
        <ProfileSection
          title="Рабочий график"
          description="График отображается в календаре и используется для фильтрации ремонтов во время смены."
        >
          <div className="pc-fields">
            <label className="pc-field">
              Начало смены
              <input
                required
                type="time"
                value={s.shiftStart}
                onChange={(e) => form.update({ shiftStart: e.target.value })}
              />
            </label>
            <label className="pc-field">
              Конец смены
              <input
                required
                type="time"
                value={s.shiftEnd}
                onChange={(e) => form.update({ shiftEnd: e.target.value })}
              />
            </label>
          </div>
          <fieldset className="pc-stack">
            <legend>Рабочие дни</legend>
            <div className="pc-chips">
              {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((label, i) => (
                <button
                  type="button"
                  aria-pressed={s.workDays.includes(i + 1)}
                  key={label}
                  onClick={() => {
                    const next = s.workDays.includes(i + 1)
                      ? s.workDays.filter((v) => v !== i + 1)
                      : [...s.workDays, i + 1].sort()
                    if (next.length) form.update({ workDays: next })
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <small className="pc-muted">Нужен хотя бы один рабочий день.</small>
          </fieldset>
          <ProfileToggle
            label="Во время смены показывать только мои ремонты"
            description="Применяется к общему списку ремонтов в аналитике."
            checked={s.shiftOnlyMyRepairs}
            onChange={(v) => form.update({ shiftOnlyMyRepairs: v })}
          />
        </ProfileSection>
        <ProfileSection
          title="Список ремонтов"
          description="Эти настройки меняют отображение ремонтов в аналитике, но не назначают работы и не отправляют сообщения."
        >
          <ProfileToggle
            label="Мои ремонты первыми"
            checked={s.repairsShowMineFirst}
            onChange={(v) => form.update({ repairsShowMineFirst: v })}
          />
          <ProfileToggle
            label="Сразу включать фильтр «В работе»"
            checked={s.repairsAutoFilterInProgress}
            onChange={(v) => form.update({ repairsAutoFilterInProgress: v })}
          />
          <div className="pc-fields">
            <label className="pc-field">
              Скрывать завершённые старше, дней
              <input
                required
                type="number"
                min={0}
                max={365}
                value={s.repairsHideCompletedOlderThanDays}
                onChange={(e) =>
                  form.update({
                    repairsHideCompletedOlderThanDays: Number(e.target.value),
                  })
                }
              />
              <small>0 — показывать все завершённые ремонты.</small>
            </label>
          </div>
          <details className="pc-details">
            <summary>Шаблон комментария</summary>
            <label className="pc-field">
              Текст для быстрой вставки
              <textarea
                maxLength={1000}
                rows={4}
                value={s.repairsCommentTemplate}
                onChange={(e) =>
                  form.update({ repairsCommentTemplate: e.target.value })
                }
              />
              <small>
                Перед отправкой в ремонте текст можно отредактировать.
              </small>
            </label>
          </details>
        </ProfileSection>
        <ProfileSection
          title="Напоминания о начале работ"
          description="Показываются в разделе ремонтов аналитики, когда он открыт. Фоновые push-уведомления не отправляются."
        >
          <ProfileToggle
            label="Показывать предстоящие работы"
            checked={s.repairsStartNotificationsEnabled}
            onChange={(v) =>
              form.update({ repairsStartNotificationsEnabled: v })
            }
          />
          <fieldset
            disabled={!s.repairsStartNotificationsEnabled}
            className="pc-fields"
          >
            <CustomSelect
              label="Напомнить за"
              value={String(s.repairsNotifyBeforeMinutes)}
              onChange={(v) =>
                form.update({ repairsNotifyBeforeMinutes: Number(v) })
              }
              options={[10, 20, 30].map((v) => ({
                value: String(v),
                label: `${v} минут`,
              }))}
            />
            <CustomSelect
              label="Какие работы учитывать"
              value={s.repairsNotificationScope}
              onChange={(v) => form.update({ repairsNotificationScope: v })}
              options={[
                { value: 'mine', label: 'Мои ремонты' },
                { value: 'all', label: 'Все доступные ремонты' },
              ]}
            />
          </fieldset>
        </ProfileSection>
        <ProfileSection
          title="Список аварий"
          description="Настройки списка, звука и подтверждения закрытия в разделе «Аварии»."
        >
          <div className="pc-fields">
            <CustomSelect
              label="Сортировка по умолчанию"
              value={s.alarmsDefaultSort}
              onChange={(v) => form.update({ alarmsDefaultSort: v })}
              options={[
                { value: 'criticality', label: 'По критичности' },
                { value: 'time', label: 'По времени' },
                { value: 'status', label: 'По статусу' },
              ]}
            />
            <CustomSelect
              label="Подтверждать закрытие"
              value={s.alarmsCloseConfirmation}
              onChange={(v) => form.update({ alarmsCloseConfirmation: v })}
              options={[
                { value: 'always', label: 'Всегда' },
                { value: 'critical', label: 'Только критичных аварий' },
              ]}
            />
          </div>
          <ProfileToggle
            label="Автоматически обновлять аварии"
            checked={s.alarmsAutoRefresh}
            onChange={(v) => form.update({ alarmsAutoRefresh: v })}
          />
          <ProfileToggle
            label="Звук для критичных аварий"
            description="Работает на открытой странице аварий с учётом разрешений браузера."
            checked={s.alarmsCriticalSound}
            onChange={(v) => form.update({ alarmsCriticalSound: v })}
          />
          <ProfileToggle
            label="Сразу раскрывать историю аварии"
            checked={s.alarmsExpandTimeline}
            onChange={(v) => form.update({ alarmsExpandTimeline: v })}
          />
        </ProfileSection>
      </fieldset>
      <ProfileFormFooter form={form} />
    </form>
  )
}
