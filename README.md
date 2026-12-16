# DevOps Final Project

[![CI/CD](https://github.com/TovterXD/devops-final/actions/workflows/ci-cd.yml/badge.svg?branch=main)](https://github.com/TovterXD/devops-final/actions/workflows/ci-cd.yml)

Node.js 20 отдаёт метрики через `prom-client`. Prometheus опрашивает приложение каждые 5 секунд. Grafana автоматически подключается к Prometheus и открывает дашборд с доступностью приложения, запросами и памятью процесса.

## Запуск

Нужны Docker Engine и Docker Compose v2. Из корня репозитория выполните

```sh
docker compose up -d
docker compose ps
```

Дождитесь статуса `healthy` у трёх контейнеров. Порты опубликованы только на локальном интерфейсе. Grafana открывается с правами просмотра, без входа в аккаунт.

| Адрес | Что проверить |
| --- | --- |
| [Приложение](http://127.0.0.1:3000/) | Строка `DevOps Final Project` |
| [Health](http://127.0.0.1:3000/health) | JSON `{"status":"ok"}` |
| [Метрики](http://127.0.0.1:3000/metrics) | Метрики Node.js и счётчик `http_requests_total` с метками method, route и status |
| [Prometheus Targets](http://127.0.0.1:9090/targets) | Цель `app:3000` в состоянии UP |
| [Grafana](http://127.0.0.1:3001/d/devops-final/devops-final-project) | Шесть панелей с данными Prometheus |

Обновите главную страницу несколько раз, чтобы увидеть рост счётчика. Остановка с сохранением данных — `docker compose down`. Для пересборки после изменения кода используйте `docker compose up -d --build`.

## Проверки

```sh
npm ci
npm run lint
npm test
npm run verify
```

Тесты приложения используют случайный свободный порт. При наличии `TEST_DATABASE_URL` выполняется также SQL-запрос к PostgreSQL 16. В CI эту БД предоставляет сервисный контейнер. Команда `npm run verify` проверяет работающий стек, включая запрос `up{job="app"}` через Grafana и наличие дашборда.

## Развёртывание через Ansible

Плейбук рассчитан на Ubuntu 24.04 с Ansible и правами sudo. Используйте отдельный хост или предварительно остановите локальный стек, чтобы освободить те же порты.

```sh
ansible-playbook -i localhost, deploy.yml
ansible-playbook -i localhost, deploy.yml
cd /opt/devops-final
docker compose ps
```

При необходимости плейбук устанавливает Docker и Compose v2, запускает службу Docker и копирует конфигурацию, исходники и дашборд в `/opt/devops-final`. После запуска он проверяет HTTP-ответ приложения и доступность цели через Grafana. Для повторного запуска без изменений ожидается `changed=0`. Если sudo запрашивает пароль, добавьте `-K`.

## CI/CD

В [GitHub Actions](https://github.com/TovterXD/devops-final/actions/workflows/ci-cd.yml) откройте запуск для нужного коммита. В разделе Summary видны результаты двух запусков Ansible и состояние сервисов.

1. `lint` проверяет код на Node.js 20 при push и pull request в main и develop.
2. `test` после lint запускает тесты с PostgreSQL 16, разворачивает стек через Ansible на Ubuntu и проверяет, что повторный запуск не меняет контейнеры.
3. `build-and-push` после test публикует образ только при push в main. Для `ghcr.io/tovterxd/devops-final:latest` и тега с полным SHA коммита проверяется совпадение digest.

Для слияния в main требуются pull request и успешные проверки lint и test. На самом pull request публикация образа пропускается.
