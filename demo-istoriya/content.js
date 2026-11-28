/* Собрано build.js из demo-istoriya/content.json — правь content.json, а не этот файл */
window.GIFT_PREVIEW = false;
window.GIFT_CONTENT = {
 "tier": "istoriya",
 "meta": {
  "title": "Для тебя ❤️",
  "description": "Маленькое путешествие для мамы",
  "siteUrl": "",
  "ogImage": "media/photo-03.webp"
 },
 "recipient": "мама",
 "sender": "Даша",
 "startDate": "2003-04-12",
 "occasion": "с Днём матери",
 "theme": "plum",
 "music": {
  "file": "media/music.mp3",
  "volume": 0.5,
  "start": 19,
  "duration": 237.05712
 },
 "sfx": false,
 "intro": {
  "title": "Мама и Даша",
  "subtitle": "{days} {daysWord} рядом",
  "enabled": true,
  "thumbs": [
   "media/intro/photo-01.webp",
   "media/intro/photo-03.webp",
   "media/intro/photo-02.webp",
   "media/intro/photo-04.webp",
   "media/intro/photo-05.webp",
   "media/intro/photo-06.webp",
   "media/intro/photo-07.webp",
   "media/intro/photo-09.webp"
  ]
 },
 "password": {
  "enabled": true,
  "answer": [
   "12.04.2003",
   "12 апреля"
  ],
  "title": "Это только для тебя, мама",
  "hint": "Введи дату моего рождения (для демо: 12.04.2003)",
  "placeholder": "ДД.ММ.ГГГГ"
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
   "eyebrow": "с Днём матери",
   "title": "{days} {daysWord} рядом",
   "recipientLine": "для мамы",
   "subtitle": "Я собрала здесь немного нашего тепла.",
   "button": "Начать"
  },
  {
   "type": "story",
   "transition": "fade",
   "title": "Ты всегда была рядом",
   "date": "с самого начала",
   "text": "Первые шаги, первая школа, первая двойка — и каждый раз ты говорила: «Ничего, справимся». И мы справлялись.",
   "media": [
    {
     "type": "circle",
     "src": "media/circle-zakat.mp4",
     "caption": "твой голос"
    },
    {
     "type": "photo",
     "src": "media/photo-01.webp",
     "caption": "дача, лето"
    },
    {
     "type": "circle",
     "src": "media/circle-more.mp4",
     "caption": "«с днём рождения, доча»"
    }
   ]
  },
  {
   "type": "chat",
   "transition": "fade",
   "title": "Наша переписка",
   "chatName": "Мама",
   "messages": [
    {
     "from": "them",
     "text": "Ты поела?",
     "time": "13:02"
    },
    {
     "from": "me",
     "text": "мааам, да 😄",
     "time": "13:05"
    },
    {
     "from": "them",
     "text": "Надень шапку, там ветер",
     "time": "13:05"
    },
    {
     "from": "me",
     "text": "уже надела. люблю тебя",
     "time": "13:06"
    },
    {
     "from": "them",
     "text": "И я тебя ❤️",
     "time": "13:06"
    }
   ],
   "after": "Самые важные слова — самые простые"
  },
  {
   "type": "carousel",
   "transition": "fade",
   "title": "Наши моменты",
   "intro": "Покрути — они всё время возвращаются.",
   "photos": [
    {
     "src": "media/photo-03.webp",
     "caption": "наш выпускной"
    },
    {
     "src": "media/photo-02.webp",
     "caption": "море"
    },
    {
     "src": "media/photo-04.webp",
     "caption": "вечерний город"
    },
    {
     "src": "media/photo-05.webp",
     "caption": "горы"
    },
    {
     "src": "media/photo-06.webp",
     "caption": "мы вдвоём"
    },
    {
     "src": "media/photo-07.webp",
     "caption": "закат"
    }
   ]
  },
  {
   "type": "timeline",
   "transition": "page",
   "title": "Наш путь",
   "events": [
    {
     "date": "12.04.2003",
     "title": "Я появилась",
     "text": "И у тебя стало на одну заботу больше.",
     "photo": "media/photo-09.webp"
    },
    {
     "date": "2010",
     "title": "Первый класс",
     "text": "Ты волновалась больше меня."
    },
    {
     "date": "2021",
     "title": "Выпускной",
     "text": "Ты плакала, я делала вид, что нет.",
     "photo": "media/photo-08.webp"
    },
    {
     "date": "сегодня",
     "title": "{days} {daysWord} рядом",
     "text": "И я очень этому рада."
    }
   ]
  },
  {
   "type": "reasons",
   "transition": "heart",
   "title": "За что я тебя люблю",
   "cards": [
    {
     "text": "За то, что ты всегда ждёшь"
    },
    {
     "text": "За твои пироги по воскресеньям"
    },
    {
     "text": "За «справимся» в самые трудные дни"
    },
    {
     "text": "За то, что ты — моя мама"
    }
   ],
   "done": "И это только начало списка ♥"
  },
  {
   "type": "letter",
   "transition": "page",
   "title": "Письмо для тебя",
   "envelopeLabel": "маме",
   "text": "Мамочка,\n\nспасибо тебе за каждый из этих {days} дней. За терпение, за тепло, за то, что ты всегда на моей стороне.\n\nЯ очень тебя люблю.",
   "signature": "Твоя Даша"
  },
  {
   "type": "finale",
   "transition": "zoom",
   "eyebrow": "с Днём матери",
   "title": "Ты — мой дом",
   "counterLabel": "мы рядом уже",
   "phrase": "Спасибо за всё, мама.",
   "button": "Пройти заново"
  }
 ]
};
