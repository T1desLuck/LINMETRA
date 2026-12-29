# Как участвовать / Contributing

Спасибо, что хотите сделать Linmetra лучше.

## Идеи и ошибки

Откройте [Issue](https://github.com/T1desLuck/LINMETRA/issues) и выберите шаблон. Напишите устройство, браузер и что вы делали. Не прикладывайте личные фотографии.

## Изменения в коде

1. Сделайте форк и отдельную ветку.
2. Запустите сайт локально: `python -m http.server 8000`.
3. Проверьте изменения на компьютере и на телефоне.
4. Отправьте Pull Request с коротким описанием: что изменилось и зачем.

Правила проекта:

- чистый JavaScript без фреймворков и сборки;
- фото никуда не отправляются: никаких внешних запросов, аналитики и CDN;
- каждый новый текст добавляется на двух языках в `js/i18n.js`;
- экран и экспорт рисуются одним кодом (`js/core.js`);
- после изменения списка файлов обновите `FILES` и `CACHE` в `sw.js`.

## In English

Bug reports and pull requests are welcome, in Russian or English. Keep it plain JavaScript with no build step, make no external requests, add every new string in both languages, and check both a computer and a phone.
