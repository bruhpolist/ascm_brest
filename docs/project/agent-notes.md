# Памятка для следующей сессии

Проверено 05.11.2026 в `main`. Сначала `git status --short`, затем нужный модуль.
MQTT развивается в `stand`; поддержка Railway теперь подготовлена и для main.
Не добавлять в Git приватную `.railway/`; значения credentials не выводить.

## Последние изменения

- Railway: `npm run deploy:main` / `npm run deploy:stand` из этой рабочей копии
  main. Скрипт извлекает целевую локальную ветку, не переключает checkout,
  разделяет проекты/Postgres и сохраняет target-ID в игнорируемой .railway.
  Main дополнен production config/static/bootstrap-admin, относительным API/WSS,
  PORT, безопасным первым администратором и RESERVES_DIR. Runtime-настройки
  применяются через `railway api`: новые сервисы не читают legacy Config as Code.
  Эффективные поля сверяются через ServiceInstance: environment config
  пропускает defaults и нормализует builder иначе. Подробнее:
  [деплой](../railway-deployment.md). Прежний проект ascm-stand недоступен;
  созданы два новых изолированных тестовых проекта.
  Затем по запросу пользователя перенесена локальная ascm_brest: 36 таблиц
  восстановлены в отдельные базы main/stand, исходные cloud DB сохранены.
  Ссылки databaseUrlReference в target-файлах сохранять при redeploy; не
  возвращать DATABASE_URL на исходную пустую БД. Снимки находятся в
  .railway/data-migration/1793876104168 (не выводить и не коммитить данные).
  Swagger использует относительный origin и корректные components/parameters;
  stand-адаптер скрипта сохраняет явные description после ...json(...).
- ЛК: `client/src/pages/profile/`, `widgets/profile-personalization/`.
  Шесть разделов, URL `section`, общий источник личных ремонтов, явное чтение
  событий, защищённые от ошибки загрузки формы. Палитра общая с проектом.
- Аварии: `client/src/pages/alarms/`, `server/src/modules/alarms/`.
  Native dialog внутри списка, необязательные осмотр и ремонт, ручное состояние
  отдельно от статуса обработки. Завершение требует основания. Миграция 0012;
  новый case/response API; legacy close использует те же проверки.
  Визуальная переработка: `alarm-case-journey.tsx` — этап/следующий шаг и
  памятка безопасности, `alarm-case-history.tsx` — цветные узлы с ответвлениями,
  категории, фильтры, сортировка и факты из timeline.details. Цвет всегда
  дополнен подписью и иконкой. Информирование диспетчера не автоматизировано.
- Analytics: перед изменениями читать [памятку модуля](../analytics/AI_AGENT.md).
  Общие контейнеры editor/preview/runtime, `heightPx` без округления, `classic`
  возвращает исходные страницы с сохранением пользовательских. Очередь ИИ —
  миграция 0011, каждые три часа Europe/Minsk, ручной POST возвращает 202.
- Резервы: строки сохраняются, но лимит 1000/таблицу и проблемы snapshot/restore
  не исправлены. `alarm_case_state` добавлена в operations. Не выполнять
  восстановление рабочей БД для проверки. [Аудит](../reserves-audit-2026-11-03.md).

Документация собрана в `docs/`, в корне только README. Прежние пути
`client/src/modules/analytics/{readme,AI_AGENT}.md`, `client/README.md`,
`FUNCTIONAL_CHECKLIST.md`, `TODAY_TASKS.md`, `необходимые_данные` и
`test_users.txt` перенесены; [каталог](../README.md) содержит новые адреса.

## Проверки и ограничения

Сборки client/server и целевой ESLint прошли. Тест `server/test/alarm-case.test.mjs`
проверяет реальный API/БД на отдельной создаваемой и удаляемой локальной БД
с `ALARM_TEST_DB=true`. Браузерные `client/test/{profile,alarm-case}.browser.mjs`
используют искусственные API/WS; результаты не являются проверкой production.
Команды и покрытие — в руководствах разделов.

Запуск основного API применяет миграции и включает фоновые workers. Для чтения
БД сервер запускать не нужно. Секреты не переносить в документы.
Рабочая локальная БД и накопленные локальные MQTT-данные не менялись.
05.11 выполнены новые облачные deployment main/stand по прямому запросу пользователя.
