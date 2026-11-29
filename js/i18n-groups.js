/* ================= ПЕРЕВОДЫ: группы людей и разделы барьеров =================
   Сами названия групп и проблем — в js/data.js (GROUPS, PROBLEMS). */
Object.assign(window.I18N.ru, {
  kind_move: 'Передвижение', kind_vision: 'Зрение', kind_hearing: 'Слух',
  kind_senses: 'Шум, свет и понятность', kind_amenity: 'Удобства',
  abWhoTitle: 'Для кого эта карта',
  gh_wheelchair: 'пандусы, бордюры, лифты, ширина проходов, доступные туалеты и парковки.',
  gh_elderly: 'поручни, скамейки, освещение, ровное покрытие — для всех, кому трудно ходить.',
  gh_stroller: 'съезды, лестницы, узкие проходы.',
  gh_blind: 'тактильная плитка, звуковые светофоры, надписи Брайлем, контрастная разметка. Сайт работает с экранным диктором (TalkBack, VoiceOver), карточку места можно прослушать.',
  gh_deaf: 'табло вместо голосовых объявлений, сурдоперевод и связь текстом. Вся информация на сайте — текстом.',
  gh_sensory: 'шумомер, громкие и яркие места, толпы — например, при ПТСР, аутизме, мигрени, эпилепсии.',
  gh_cognitive: 'понятные указатели и пиктограммы, спокойные места. На сайте — простые слова, озвучка и крупный текст.'
});
Object.assign(window.I18N.ru.who, { blind: 'для незрячих', deaf: 'для глухих', cognitive: 'для людей с ментальными особенностями' });
window.I18N.ru.quick.push('Удобные места для незрячих');

Object.assign(window.I18N.ky, {
  kind_move: 'Жүрүү', kind_vision: 'Көрүү', kind_hearing: 'Угуу',
  kind_senses: 'Ызы-чуу, жарык жана түшүнүктүүлүк', kind_amenity: 'Ыңгайлуулуктар',
  abWhoTitle: 'Бул карта ким үчүн',
  gh_wheelchair: 'пандустар, бордюрлар, лифттер, өтмөктүн кеңдиги, жеткиликтүү даараткана жана унаа токтотуучу жайлар.',
  gh_elderly: 'туткалар, отургучтар, жарык, тегиз жол — жүрүү кыйын болгондордун баары үчүн.',
  gh_stroller: 'түшүүчү жолдор, тепкичтер, тар өтмөктөр.',
  gh_blind: 'тактилдик плитка, үндүү светофорлор, Брайль жазуулары, контрасттуу белгилер. Сайт экран окугуч (TalkBack, VoiceOver) менен иштейт, жердин карточкасын угууга болот.',
  gh_deaf: 'үн менен кулактандыруунун ордуна табло, сурдо которуу жана текст аркылуу байланыш. Сайттагы бардык маалымат — текст менен.',
  gh_sensory: 'ызы-чуу өлчөгүч, катуу жана өтө жарык жерлер, эл көп жерлер — мисалы, ПТСР, аутизм, шакый, эпилепсия учурунда.',
  gh_cognitive: 'түшүнүктүү көрсөткүчтөр жана пиктограммалар, тынч жерлер. Сайтта — жөнөкөй сөздөр, үн менен окуу жана ири текст.'
});
Object.assign(window.I18N.ky.who, { blind: 'көзү көрбөгөндөр үчүн', deaf: 'укпагандар үчүн', cognitive: 'акыл-эс өзгөчөлүгү бар адамдар үчүн' });
window.I18N.ky.quick.push('Көзү көрбөгөндөргө ыңгайлуу жерлер');

Object.assign(window.I18N.en, {
  kind_move: 'Getting around', kind_vision: 'Vision', kind_hearing: 'Hearing',
  kind_senses: 'Noise, light and clarity', kind_amenity: 'Facilities',
  abWhoTitle: 'Who this map is for',
  gh_wheelchair: 'ramps, curbs, lifts, path width, accessible toilets and parking.',
  gh_elderly: 'handrails, benches, lighting, even surfaces — for anyone who finds walking hard.',
  gh_stroller: 'curb ramps, stairs, narrow passages.',
  gh_blind: 'tactile paving, audible traffic signals, Braille signs, contrast markings. The site works with screen readers (TalkBack, VoiceOver), and place cards can be read aloud.',
  gh_deaf: 'displays instead of voice announcements, sign language and text contact. Everything on the site is in text.',
  gh_sensory: 'noise meter, loud and bright places, crowds — for example with PTSD, autism, migraine or epilepsy.',
  gh_cognitive: 'clear signs and pictograms, calm places. The site uses simple words, read-aloud and large text.'
});
Object.assign(window.I18N.en.who, { blind: 'for blind people', deaf: 'for deaf people', cognitive: 'for people with cognitive disabilities' });
window.I18N.en.quick.push('Places good for blind people');
