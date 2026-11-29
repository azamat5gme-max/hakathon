/* =====================================================================
   ДАННЫЕ КАРТЫ — всё, что нужно поменять, находится в этом файле.

   Текст можно писать на трёх языках:  { ru: '…', ky: '…', en: '…' }
   или просто строкой на одном языке — тогда он покажется во всех языках.

   1) CITY.center — координаты центра района (сейчас площадь Ала-Тоо).
   2) LOCATIONS — точки. Пока стоят ПРИМЕРЫ. Для каждой реальной точки:
      - latlng: [широта, долгота]  (правый клик в 2GIS / Google Maps → копировать координаты)
        или offset: [метров на север, метров на восток] от центра
      - photo: 'photos/имя-файла.jpg' (положите фото в папку photos)
      - status: 'bad' | 'mid' | 'good'
      - affects: кому мешает — 'wheelchair', 'elderly', 'stroller', 'blind' (незрячие), 'deaf' (глухие),
        'sensory' (чувствительные к шуму и свету), 'cognitive' (люди с ментальными особенностями)
      - noise: 65 — уровень шума в дБ, если измеряли (шумомер на сайте)
   ===================================================================== */

window.CITY = {
  name: { ru: 'Бишкек', ky: 'Бишкек', en: 'Bishkek' },
  district: { ru: 'Центр города', ky: 'Шаардын борбору', en: 'City centre' },
  center: [42.8765, 74.6035], // площадь Ала-Тоо
  zoom: 15
};

window.CATEGORIES = {
  bus:    { icon: 'bus', label: { ru: 'Остановки', ky: 'Аялдамалар', en: 'Bus stops' } },
  park:   { icon: 'trees', label: { ru: 'Парки и дворы', ky: 'Парктар, короолор', en: 'Parks & yards' } },
  gov:    { icon: 'building-bank', label: { ru: 'Гос. здания', ky: 'Мамл. имараттар', en: 'Gov. buildings' } },
  public: { icon: 'building-store', label: { ru: 'Общ. места', ky: 'Коомдук жайлар', en: 'Public places' } }
};

window.GROUPS = {
  wheelchair: { icon: 'wheelchair', label: { ru: 'Колясочники', ky: 'Арабачадагылар', en: 'Wheelchair users' } },
  elderly:    { icon: 'old', label: { ru: 'Пожилые', ky: 'Улгайгандар', en: 'Elderly' } },
  stroller:   { icon: 'baby-carriage', label: { ru: 'Мамы с колясками', ky: 'Бала арабалуу апалар', en: 'Parents with strollers' } },
  blind:      { icon: 'eye-off', label: { ru: 'Незрячие и слабовидящие', ky: 'Көзү көрбөгөндөр жана начар көргөндөр', en: 'Blind & low vision' } },
  deaf:       { icon: 'ear-off', label: { ru: 'Глухие и слабослышащие', ky: 'Укпагандар жана начар уккандар', en: 'Deaf & hard of hearing' } },
  /* Люди с повышенной чувствительностью к шуму, яркому свету и толпе (например, при ПТСР, аутизме, мигрени, эпилепсии) */
  sensory:    { icon: 'headphones', label: { ru: 'Чувствительные к шуму и свету', ky: 'Ызы-чууга жана жарыкка сезимталдар', en: 'Sensitive to noise & light' } },
  cognitive:  { icon: 'brain', label: { ru: 'Люди с ментальными особенностями', ky: 'Акыл-эс өзгөчөлүгү бар адамдар', en: 'Cognitive disabilities' } }
};

window.STATUS = {
  bad:  { color: '#dc2626', label: { ru: 'Недоступно', ky: 'Жеткиликсиз', en: 'Not accessible' } },
  mid:  { color: '#d97706', label: { ru: 'Есть трудности', ky: 'Кыйынчылыктар бар', en: 'Some difficulties' } },
  good: { color: '#16a34a', label: { ru: 'Доступно', ky: 'Жеткиликтүү', en: 'Accessible' } }
};

window.COMMENT_TYPES = {
  experience: { ru: 'Мой опыт', ky: 'Менин тажрыйбам', en: 'My experience' },
  change:     { ru: 'Что-то изменилось', ky: 'Бир нерсе өзгөрдү', en: 'Something changed' },
  problem:    { ru: 'Новая проблема', ky: 'Жаңы көйгөй', en: 'New problem' }
};

window.LOCATIONS = [
  /* Здесь будут ваши точки. Образец — скопируйте блок ниже (без этих комментариев), вставьте и заполните.
     Текст можно писать одним языком (title: 'Остановка …') или тремя: { ru: '…', ky: '…', en: '…' }.
     А можно ставить метки прямо на сайте — кнопкой «+ Сообщить о барьере».

  {
    id: 'stop-1', category: 'bus', status: 'bad', problems: ['noRamp', 'highCurb'],
    latlng: [42.8765, 74.6035], photo: 'photos/stop-1.jpg',
    title: { ru: 'Остановка «…»', ky: '«…» аялдамасы', en: '“…” bus stop' },
    address: { ru: 'ул. …, 1', ky: '… көч., 1', en: '1 … St.' },
    issues: { ru: ['Высокий бордюр — нет съезда'], ky: ['Бийик бордюр — түшүүчү жол жок'], en: ['High curb — no curb ramp'] },
    good: [],
    affects: ['wheelchair', 'stroller', 'elderly'],
    noise: 68,               // необязательно: шум в дБ (по шумомеру)
    tip: { ru: '…', ky: '…', en: '…' },
    checked: '2026-11-18',
    comments: []
  },
  */
];

/* Координаты точки: latlng, если указан, иначе считаем из offset (метры от центра). */
window.BB_latlng = function (loc) {
  if (loc.latlng) return loc.latlng;
  var c = window.CITY.center, o = loc.offset || [0, 0];
  var lat = c[0] + o[0] / 111320;
  var lng = c[1] + o[1] / (111320 * Math.cos(c[0] * Math.PI / 180));
  return [lat, lng];
};

/* Типы проблем — по ним считается статистика сообщений и работает фильтр «показать на карте».
   В точках выше: problems: ['noRamp', 'highCurb', …]
   kind — раздел в форме «Что мешает?»: move (передвижение), vision (зрение), hearing (слух),
          senses (шум, свет, понятность), amenity (удобства), other.
   who  — кому эта проблема мешает (для фильтра «Для кого барьер», даже если житель не отметил группы). */
window.PROBLEMS = {
  noRamp:     { kind: 'move', who: ['wheelchair', 'stroller'], icon: 'wheelchair-off', label: { ru: 'Нет пандуса / съезда', ky: 'Пандус / түшүүчү жол жок', en: 'No ramp' } },
  steepRamp:  { kind: 'move', who: ['wheelchair', 'stroller'], icon: 'trending-up', label: { ru: 'Слишком крутой пандус', ky: 'Пандус өтө тик', en: 'Ramp too steep' } },
  highCurb:   { kind: 'move', who: ['wheelchair', 'stroller', 'elderly'], icon: 'arrow-bar-to-up', label: { ru: 'Высокий бордюр', ky: 'Бийик бордюр', en: 'High curb' } },
  stairsOnly: { kind: 'move', who: ['wheelchair', 'stroller', 'elderly'], icon: 'stairs', label: { ru: 'Только лестница', ky: 'Тепкич гана', en: 'Stairs only' } },
  noElevator: { kind: 'move', who: ['wheelchair', 'stroller', 'elderly'], icon: 'elevator-off', label: { ru: 'Нет лифта или он не работает', ky: 'Лифт жок же иштебейт', en: 'No lift, or it’s broken' } },
  narrow:     { kind: 'move', who: ['wheelchair', 'stroller'], icon: 'arrows-horizontal', label: { ru: 'Узкий проход / дверь', ky: 'Тар өтмөк / эшик', en: 'Narrow path / door' } },
  badSurface: { kind: 'move', who: ['wheelchair', 'stroller', 'elderly', 'blind'], icon: 'road-off', label: { ru: 'Ямы, плохое покрытие', ky: 'Чуңкурлар, начар жол', en: 'Potholes, bad surface' } },
  noHandrail: { kind: 'move', who: ['elderly', 'blind'], icon: 'hand-off', label: { ru: 'Нет поручней', ky: 'Тутка жок', en: 'No handrails' } },
  blocked:    { kind: 'move', who: ['wheelchair', 'stroller', 'blind'], icon: 'barrier-block', label: { ru: 'Проход заставлен', ky: 'Жол тосулган', en: 'Path blocked' } },

  noTactile:  { kind: 'vision', who: ['blind'], icon: 'grid-dots', label: { ru: 'Нет тактильной плитки', ky: 'Тактилдик плитка жок', en: 'No tactile paving' } },
  noSoundSignal: { kind: 'vision', who: ['blind'], icon: 'traffic-lights', label: { ru: 'Светофор без звукового сигнала', ky: 'Үн сигналы жок светофор', en: 'No audible traffic signal' } },
  noBraille:  { kind: 'vision', who: ['blind'], icon: 'braille', label: { ru: 'Нет надписей Брайлем и крупным шрифтом', ky: 'Брайль жана ири арип менен жазуу жок', en: 'No Braille or large-print signs' } },
  lowContrast: { kind: 'vision', who: ['blind', 'elderly'], icon: 'contrast-off', label: { ru: 'Ступени и стеклянные двери без яркой разметки', ky: 'Тепкичтерде жана айнек эшиктерде ачык белги жок', en: 'Steps or glass doors without contrast marking' } },
  noLight:    { kind: 'vision', who: ['elderly', 'blind'], icon: 'bulb-off', label: { ru: 'Плохое освещение', ky: 'Жарык начар', en: 'Poor lighting' } },

  noVisualInfo: { kind: 'hearing', who: ['deaf'], icon: 'device-tv-off', label: { ru: 'Объявления только голосом, нет табло', ky: 'Кулактандыруу үн менен гана, табло жок', en: 'Voice-only announcements, no display' } },
  noSignLanguage: { kind: 'hearing', who: ['deaf'], icon: 'hand-love-you', label: { ru: 'Нет сурдопереводчика или связи текстом', ky: 'Сурдо котормочу же текст аркылуу байланыш жок', en: 'No sign language or text contact' } },

  loud:       { kind: 'senses', who: ['sensory'], icon: 'volume', label: { ru: 'Громко, резкие звуки', ky: 'Катуу, кескин үндөр', en: 'Loud or sudden noises' } },
  brightLight: { kind: 'senses', who: ['sensory'], icon: 'sun', label: { ru: 'Яркий или мигающий свет', ky: 'Өтө ачык же жымыңдаган жарык', en: 'Bright or flashing lights' } },
  crowded:    { kind: 'senses', who: ['sensory', 'cognitive'], icon: 'users', label: { ru: 'Много людей, толкотня', ky: 'Эл көп, ыгы-жыгы', en: 'Crowded' } },
  confusingSigns: { kind: 'senses', who: ['cognitive', 'elderly'], icon: 'directions-off', label: { ru: 'Непонятные указатели, нет пиктограмм', ky: 'Түшүнүксүз көрсөткүчтөр, пиктограммалар жок', en: 'Confusing signs, no pictograms' } },

  noToilet:   { kind: 'amenity', who: ['wheelchair', 'elderly', 'stroller'], icon: 'toilet-paper-off', label: { ru: 'Нет доступного туалета', ky: 'Жеткиликтүү даараткана жок', en: 'No accessible toilet' } },
  noParking:  { kind: 'amenity', who: ['wheelchair'], icon: 'parking-off', label: { ru: 'Нет парковки для людей с инвалидностью', ky: 'Майыптыгы бар адамдар үчүн унаа токтотуучу жай жок', en: 'No accessible parking' } },
  noBench:    { kind: 'amenity', who: ['elderly'], icon: 'armchair-off', label: { ru: 'Нет скамейки / навеса', ky: 'Отургуч / күнкалкан жок', en: 'No bench / shelter' } },
  other:      { kind: 'other', who: [], icon: 'dots-circle-horizontal', label: { ru: 'Другое', ky: 'Башка', en: 'Other' } }
};
