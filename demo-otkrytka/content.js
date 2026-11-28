/* Собрано build.js из demo-otkrytka/content.json — правь content.json, а не этот файл */
window.GIFT_PREVIEW = false;
window.GIFT_CONTENT = {
 "tier": "otkrytka",
 "meta": {
  "title": "Для тебя ❤️",
  "description": "Маленькая открытка о нас",
  "siteUrl": "",
  "ogImage": "media/photo-03.webp"
 },
 "recipient": "Лера",
 "sender": "Костя",
 "startDate": "2025-06-21",
 "occasion": "наш день",
 "theme": "plum",
 "music": {
  "file": "media/music.mp3",
  "volume": 0.55,
  "start": 19,
  "duration": 237.05712
 },
 "sfx": false,
 "intro": {
  "title": "Лера и Костя",
  "enabled": true,
  "thumbs": [
   "media/intro/photo-01.webp",
   "media/intro/photo-02.webp",
   "media/intro/photo-03.webp",
   "media/intro/photo-04.webp"
  ]
 },
 "password": {
  "enabled": false
 },
 "footer": {
  "enabled": true,
  "text": "Сделано с любовью в",
  "handle": "@имя_бота",
  "url": "https://t.me/имя_бота"
 },
 "chapters": [
  {
   "type": "cover",
   "transition": "zoom",
   "eyebrow": "21 июня · наш день",
   "recipientLine": "для Леры",
   "subtitle": "Маленькая открытка про нас.\nЛистай медленно.",
   "button": "Открыть открытку"
  },
  {
   "type": "story",
   "transition": "heart",
   "title": "Тот самый вечер",
   "date": "21 июня 2025",
   "text": "Самая короткая ночь в году оказалась самой длинной в моей жизни — мы проговорили до рассвета и не заметили.",
   "media": [
    {
     "type": "circle",
     "src": "media/circle-zakat.mp4",
     "caption": "твой первый кружок"
    },
    {
     "type": "photo",
     "src": "media/photo-01.webp",
     "caption": "рассвет на набережной"
    }
   ]
  },
  {
   "type": "chat",
   "transition": "fade",
   "title": "Как всё начиналось",
   "messages": [
    {
     "from": "them",
     "text": "ты уже спишь?",
     "time": "03:12"
    },
    {
     "from": "me",
     "text": "нет, смотрю на небо и думаю, что ты тоже его видишь",
     "time": "03:13"
    },
    {
     "from": "them",
     "text": "вижу 🙈",
     "time": "03:13"
    }
   ],
   "after": "…и с тех пор мы смотрим на одно небо"
  },
  {
   "type": "polaroids",
   "transition": "fade",
   "title": "Наши кадры",
   "intro": "Всего четыре — но каждый как целое лето.",
   "photos": [
    {
     "src": "media/photo-01.webp",
     "caption": "рассвет"
    },
    {
     "src": "media/photo-02.webp",
     "caption": "море!"
    },
    {
     "src": "media/photo-03.webp",
     "caption": "мы"
    },
    {
     "src": "media/photo-04.webp",
     "caption": "вечер в городе"
    }
   ]
  },
  {
   "type": "finale",
   "transition": "zoom",
   "eyebrow": "21 июня · наш день",
   "title": "Ты — мой самый тёплый день",
   "phrase": "Спасибо, что ты есть. Люблю.",
   "button": "Ещё раз"
  }
 ]
};
