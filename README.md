# Mallean's Pinger

![preview](screenshots/banner.png)

Расширение для [SillyTavern](https://github.com/SillyTavern/SillyTavern): пингует список API-эндпоинтов прямо из SillyTavern и показывает задержку до каждого. URL содержат `/v1` — готовые базовые адреса для вставки в таверну в один клик.

## Возможности

- Пинг эндпоинтов прямо из SillyTavern — без сервера и без сторонних сервисов
- **Группы поставщиков**: LinkApi, DDtokens, OpenRouter, ElectronHub, ProxyApi — плюс любые свои группы; заголовки групп в списках, эндпоинты одной группы держатся вместе
- **Настройки отображения**: самостоятельно выбираешь, что показывать в плавающей панели (группы, URL, задержку, кнопки, сводку, футер), а что — только в настройках расширения; для каждого эндпоинта отдельная галочка «Панель»
- Сортировка по задержке и по названию, цветовая индикация: быстро / средне / медленно / недоступен
- Копирование URL в один клик из плавающей панели
- Плавающая панель: перетаскивание за заголовок, изменение размера за угол, панель запоминает позицию
- 7 тем иконки на выбор 

## Стандартные эндпоинты

| Группа | BaseURL |
|---|---|
| LinkApi | `https://linkapi.ai/v1` · `https://api.linkapi.ai/v1` · `https://linkapi.pro/v1` · `https://hk.linkapi.ai/v1` · `https://ru.linkapi.ai/v1` · `https://jp.linkapi.ai/v1` · `https://cdn.linkapi.ai/v1` |
| DDtokens | `https://ddtnew.com/v1` |
| OpenRouter | `https://openrouter.ai/api/v1` |
| ProxyApi | `https://api.proxyapi.ru/v1` |

## Установка

### Через менеджер расширений (рекомендуется)

1. В SillyTavern открой иконку «Расширения» (волшебная палочка), вкладка **Manage extensions**
2. Нажми **Install extension** и вставь адрес этого репозитория (https://github.com/Mallean1/mallean-s-pinger.git)
3. Дождись окончания загрузки и перезагрузи SillyTavern

### Вручную

1. На странице репозитория: **Code → Download ZIP**, распакуй архив
2. Положи папку `malleans-pinger` в `SillyTavern/data/<профиль>/extensions/`
3. Перезагрузи SillyTavern

