// i18n.js — نصوص الواجهة بالعربي والإنجليزي / UI strings (Arabic + English)
export const STRINGS = {
  ar: {
    'app.name': 'AI Game Studio',
    'app.tagline': 'من فكرة إلى لعبة تشتغل في المتصفح',
    'nav.help': 'كيف يعمل؟',
    'side.projects': 'مشاريعي',
    'side.new': '+ فكرة جديدة',
    'side.hint': 'المشاريع محفوظة في متصفحك فقط.',
    'form.title': 'فكرة اللعبة',
    'form.idea': 'اسم الفكرة / جملة واحدة',
    'form.ideaPh': 'مثال: طيارة حربية تدافع عن ساحل صحراوي',
    'form.details': 'الوصف والتفاصيل',
    'form.detailsPh': 'اكتب كل اللي في دماغك: اللاعب بيعمل إيه، الأعداء، طريقة الفوز والخسارة، الإحساس العام، ألوان، أي حاجة.',
    'form.genre': 'نوع اللعبة',
    'form.scope': 'الحجم',
    'form.gameLang': 'لغة نص اللعبة',
    'form.models': 'الموديلات والأدوار (اختياري)',
    'form.refresh': 'تحديث قائمة الموديلات',
    'form.showPaid': 'اعرض المدفوع أيضًا',
    'form.repairs': 'محاولات الإصلاح',
    'form.modelsHint': 'الأدوار: منسّق يوزّع المهام، مصمم للقصة، مبرمج للكود، مراجع للفيزياء. أي موديل مجاني في OpenRouter يشتغل.',
    'form.keyTitle': 'مفتاح OpenRouter (بتاعك)',
    'form.checkKey': 'تحقق',
    'form.getKey': 'احصل على مفتاح',
    'form.remember': 'احفظه في هذا المتصفح فقط',
    'form.keyHint': 'المفتاح بيتبعت لـ OpenRouter بس، من متصفحك مباشرة. مفيش سيرفر بيشوفه. مفتاح واحد بيفتح كل الموديلات وفيه موديلات مجانية.',
    'form.run': 'ابدأ البناء',
    'form.demo': 'تجربة بدون مفتاح',
    'form.stop': 'إيقاف',
    'run.title': 'جاري البناء',
    'run.log': 'السجل',
    'player.full': 'ملء الشاشة',
    'player.download': 'تحميل اللعبة',
    'player.code': 'الكود',
    'player.hint': 'اللعبة شغالة هنا. لو الأزرار مش بتشتغل، دوس جوه الإطار الأول.',
    'help.title': 'كيف يعمل؟',
    'help.privacy': 'مفتاحك ومشاريعك في متصفحك فقط.',
    'foot.built': 'مشروع مفتوح المصدر على GitHub',
    'genre.auto': 'سيبها للمنسّق',
    'genre.action3d': 'أكشن ثلاثي الأبعاد (منظور خلف اللاعب)',
    'genre.topdown': 'منظور علوي',
    'genre.shooter': 'شوتر / دفاع',
    'genre.racing': 'سباق',
    'genre.platformer': 'منصات وقفز',
    'genre.puzzle': 'ألغاز',
    'scope.tiny': 'صغيرة (فكرة واحدة)',
    'scope.small': 'متوسطة',
    'scope.medium': 'أكبر شوية',
    'lang.ar': 'عربي',
    'lang.en': 'إنجليزي',
    'lang.both': 'الاتنين',
    'role.planner': 'المنسّق',
    'role.designer': 'القصة والتصميم',
    'role.coder': 'الكود',
    'role.reviewer': 'الفيزياء والمراجعة',
    'stage.plan': 'المنسّق بيقرأ الفكرة ويوزّع الأدوار',
    'stage.design': 'تصميم اللعبة (قصة + ميكانيكا + مهام)',
    'stage.code': 'كتابة كود اللعبة',
    'stage.validate': 'تشغيل اللعبة وفحص الأخطاء',
    'stage.review': 'مراجعة الفيزياء والجيمبلاي',
    'stage.repair': 'إصلاح الأخطاء',
    'stage.demo': 'تجربة محلية بدون مفتاح',
    'stage.ready': 'جاهزة للعب',
    'stage.failed': 'البناء وقف',
    'run.running': 'شغال',
    'run.seconds': 'ث',
    'run.tokens': 'حرف',
    'msg.needIdea': 'اكتب فكرة اللعبة الأول.',
    'msg.needKey': 'محتاج مفتاح OpenRouter. تقدر تجرب الديمو من غير مفتاح.',
    'msg.keyOk': 'المفتاح شغال.',
    'msg.keyBad': 'المفتاح مش شغال',
    'msg.noModels': 'مش عارف أجيب قائمة الموديلات. اكتب اسم الموديل بنفسك أو جرّب تاني.',
    'msg.loading': 'جاري تحميل الموديلات…',
    'msg.ready': 'خلصت. اللعبة شغالة تحت 👇',
    'msg.failed': 'البناء وقف. شوف السجل تحت.',
    'msg.aborted': 'وقفت البناء.',
    'msg.repairRound': 'محاولة إصلاح',
    'msg.validOk': 'اللعبة اشتغلت من غير أخطاء',
    'msg.validBad': 'في أخطاء في التشغيل',
    'msg.demoNote': 'دي تجربة محلية بدون مفتاح: بتمشي بنفس الخطوات بالظبط على لعبة محفوظة، عشان تشوف الشكل قبل ما تحط مفتاحك.',
    'msg.demoDone': 'دي لعبة الديمو جاهزة. حط مفتاحك وابعت فكرتك عشان تعمل لعبتك.',
    'help.body': `
      <p><b>الفكرة:</b> بتكتب فكرة لعبتك ووصفها، وبتحط مفتاح OpenRouter بتاعك. المفتاح ده بيفتح كل الموديلات (وفيه موديلات مجانية)، فمش محتاج مفتاح لكل شركة.</p>
      <ol>
        <li><b>المنسّق</b> بيقرأ الفكرة، بيحلّلها، وبيوزّع الأدوار: موديل للقصة والتصميم، موديل للكود، موديل للفيزياء والمراجعة.</li>
        <li><b>التصميم</b> بيطلع وثيقة تصميم فيها الفكرة والميكانيكا والفوز والخسارة وقائمة مهام مرتبة.</li>
        <li><b>الكود</b> بيكتب ملف واحد كامل بـ Three.js بيشتغل في المتصفح من غير أي تحميل.</li>
        <li><b>الفحص</b> بيشغّل اللعبة فعليًا في إطار مخفي، ويجمع أي خطأ، والمنسّق بيرجّع الخطأ للمبرمج لحد ما اللعبة تشتغل.</li>
        <li><b>المراجعة</b> بتراجع الفيزياء والتحكم والكاميرا، وبعدين تطلع اللعبة للعب والتحميل.</li>
      </ol>
      <p>كل مرحلة بتتحفظ، فتقدر ترجع لأي مشروع من الشمال.</p>
      <p><b>الخصوصية:</b> المفتاح بيتخزن في متصفحك (localStorage) وبيتبعت لـ OpenRouter بس. الموقع ستاتيك بالكامل على GitHub Pages، مفيش سيرفر بيستقبل حاجة.</p>
      <p><b>التكلفة:</b> اختار موديلات مجانية (معلّم عليها Free) ومش هتدفع حاجة. الموقع نفسه مجاني بالكامل.</p>`
  },
  en: {
    'app.name': 'AI Game Studio',
    'app.tagline': 'From idea to a playable game in the browser',
    'nav.help': 'How it works',
    'side.projects': 'My projects',
    'side.new': '+ New idea',
    'side.hint': 'Projects are saved in this browser only.',
    'form.title': 'Your game idea',
    'form.idea': 'Name / one line',
    'form.ideaPh': 'e.g. a fighter jet defending a desert coast',
    'form.details': 'Description and details',
    'form.detailsPh': 'Everything you have in mind: what the player does, enemies, how you win and lose, the feel, colours, anything.',
    'form.genre': 'Genre',
    'form.scope': 'Scope',
    'form.gameLang': 'In-game text language',
    'form.models': 'Models and roles (optional)',
    'form.refresh': 'Refresh model list',
    'form.showPaid': 'Show paid models too',
    'form.repairs': 'Repair attempts',
    'form.modelsHint': 'Roles: an orchestrator that splits the work, a designer for story, a coder for the code, a reviewer for physics. Any free OpenRouter model works.',
    'form.keyTitle': 'Your OpenRouter key',
    'form.checkKey': 'Check',
    'form.getKey': 'Get a key',
    'form.remember': 'Remember it in this browser only',
    'form.keyHint': 'The key goes to OpenRouter straight from your browser. No server ever sees it. One key opens every model, and some are free.',
    'form.run': 'Build it',
    'form.demo': 'Try without a key',
    'form.stop': 'Stop',
    'run.title': 'Building',
    'run.log': 'Log',
    'player.full': 'Fullscreen',
    'player.download': 'Download game',
    'player.code': 'Code',
    'player.hint': 'The game runs right here. If keys do not respond, click inside the frame first.',
    'help.title': 'How it works',
    'help.privacy': 'Your key and projects stay in your browser.',
    'foot.built': 'Open source on GitHub',
    'genre.auto': 'Let the orchestrator decide',
    'genre.action3d': '3D action (third person)',
    'genre.topdown': 'Top-down',
    'genre.shooter': 'Shooter / defence',
    'genre.racing': 'Racing',
    'genre.platformer': 'Platformer',
    'genre.puzzle': 'Puzzle',
    'scope.tiny': 'Tiny (one mechanic)',
    'scope.small': 'Small',
    'scope.medium': 'Bigger',
    'lang.ar': 'Arabic',
    'lang.en': 'English',
    'lang.both': 'Both',
    'role.planner': 'Orchestrator',
    'role.designer': 'Story & design',
    'role.coder': 'Code',
    'role.reviewer': 'Physics & review',
    'stage.plan': 'The orchestrator reads the idea and assigns roles',
    'stage.design': 'Game design (story + mechanics + tasks)',
    'stage.code': 'Writing the game code',
    'stage.validate': 'Running the game and checking for errors',
    'stage.review': 'Reviewing physics and gameplay',
    'stage.repair': 'Fixing errors',
    'stage.demo': 'Local demo, no key',
    'stage.ready': 'Ready to play',
    'stage.failed': 'Build stopped',
    'run.running': 'running',
    'run.seconds': 's',
    'run.tokens': 'chars',
    'msg.needIdea': 'Write your game idea first.',
    'msg.needKey': 'An OpenRouter key is needed. You can try the demo without one.',
    'msg.keyOk': 'The key works.',
    'msg.keyBad': 'The key does not work',
    'msg.noModels': 'Could not load the model list. Type a model name yourself or try again.',
    'msg.loading': 'Loading models…',
    'msg.ready': 'Done. The game is below 👇',
    'msg.failed': 'The build stopped. See the log below.',
    'msg.aborted': 'Build stopped.',
    'msg.repairRound': 'Repair round',
    'msg.validOk': 'The game ran with no errors',
    'msg.validBad': 'Runtime errors found',
    'msg.demoNote': 'This is a local demo with no key: it runs the exact same steps on a saved game so you can see the shape of it before adding your key.',
    'msg.demoDone': 'That was the demo game. Add your key and send your own idea to build yours.',
    'help.body': `
      <p><b>The idea:</b> you write your game idea and description and paste your own OpenRouter key. One key opens every model (some are free), so you do not need a key per company.</p>
      <ol>
        <li><b>The orchestrator</b> reads the idea, analyses it and assigns roles: a model for story and design, a model for code, a model for physics and review.</li>
        <li><b>Design</b> produces a game design document: concept, mechanics, win and lose conditions, and an ordered task list.</li>
        <li><b>Code</b> writes one complete Three.js file that runs in the browser with nothing to install.</li>
        <li><b>Validation</b> actually runs the game in a hidden frame, collects any error, and the orchestrator hands the error back to the coder until the game runs.</li>
        <li><b>Review</b> checks physics, controls and camera, then the game is ready to play and download.</li>
      </ol>
      <p>Every stage is saved, so you can reopen any project from the left.</p>
      <p><b>Privacy:</b> the key is stored in your browser (localStorage) and sent only to OpenRouter. The site is fully static on GitHub Pages; no server receives anything.</p>
      <p><b>Cost:</b> pick models marked Free and you pay nothing. The site itself is free.</p>`
  }
};

let current = 'ar';
export function setLang(l) {
  current = STRINGS[l] ? l : 'ar';
  document.documentElement.lang = current;
  document.documentElement.dir = current === 'ar' ? 'rtl' : 'ltr';
  localStorage.setItem('aigs.lang', current);
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const k = el.dataset.i18n;
    const v = t(k);
    if (v) el.textContent = v;
  });
  document.querySelectorAll('[data-i18n-html]').forEach(el => {
    const v = t(el.dataset.i18nHtml);
    if (v) el.innerHTML = v;
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const v = t(el.dataset.i18nPlaceholder);
    if (v) el.placeholder = v;
  });
  document.querySelector('#langBtn').textContent = current === 'ar' ? 'EN' : 'ع';
  return current;
}
export function getLang() { return current; }
export function t(key) {
  return (STRINGS[current] && STRINGS[current][key]) || (STRINGS.ar[key]) || key;
}
export function initLang() {
  const saved = localStorage.getItem('aigs.lang');
  return setLang(saved || 'ar');
}
export function toggleLang() {
  return setLang(current === 'ar' ? 'en' : 'ar');
}
