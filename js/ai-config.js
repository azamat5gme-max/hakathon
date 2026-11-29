/* ================= ГДЕ РАБОТАЕТ ИИ (Claude) =================
   Пусто — сайт спрашивает ИИ у своего же сервера (node server.js с ключом ANTHROPIC_API_KEY).
   На GitHub Pages сервера нет, поэтому там помощник отвечает сам, по данным карты.

   Чтобы настоящий ИИ работал и на GitHub Pages: запустите server.js в интернете
   (например, на Render или Railway, с переменной ANTHROPIC_API_KEY) и впишите его адрес сюда:
     window.AI_ENDPOINT = 'https://ваш-сервер.onrender.com';
   Сервер сам ограничивает число вопросов (AI_LIMIT_PER_IP, AI_LIMIT_PER_DAY), чтобы ключ не потратили чужие. */
window.AI_ENDPOINT = '';
