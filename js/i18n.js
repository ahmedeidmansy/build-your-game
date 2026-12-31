// i18n.js — نصوص الواجهة بالعربي والإنجليزي / UI strings (Arabic + English)
export const STRINGS = {
  ar: {
    'app.name': 'Build Your Game',
    'app.tagline': 'من فكرة إلى لعبة تشتغل في المتصفح',
    'nav.help': 'كيف يعمل؟',
    'side.projects': 'مشاريعي',
    'side.new': '+ فكرة جديدة',
    'side.hint': 'المشاريع محفوظة في متصفحك، ولو سجّلت دخول بتتحفظ على السيرفر كمان.',
    'form.title': 'فكرة اللعبة',
    'form.idea': 'اسم الفكرة / جملة واحدة',
    'form.ideaPh': 'مثال: طيارة حربية تدافع عن ساحل صحراوي',
    'form.details': 'الوصف والتفاصيل',
    'form.detailsPh': 'اكتب كل اللي في دماغك: اللاعب بيعمل إيه، الأعداء، طريقة الفوز والخسارة، الإحساس العام، ألوان، أي حاجة.',
    'form.genre': 'نوع اللعبة',
    'form.scope': 'الحجم',
    'form.gameLang': 'لغة نص اللعبة',
    'form.models': 'الأدوار: أي موديل لكل دور (اختياري)',
    'form.refresh': 'تحديث الموديلات',
    'form.repairs': 'محاولات الإصلاح',
    'form.modelsHint': 'المنسّق يوزّع المهام، مصمم للقصة، مبرمج للكود، مراجع للفيزياء. تقدر تختار موديلات من أكتر من شركة في نفس المشروع.',
    'form.output': 'الناتج',
    'output.windows': 'لعبة ويندوز (تحميل)',
    'output.web': 'لعبة متصفح',
    'dl.button': 'حمّل اللعبة للويندوز',
    'dl.next': 'كمّل بناء',
    'rounds.title': 'الجولات المحفوظة:',
    'rounds.restore': 'رجّع الجولة دي',
    'rounds.working': 'بنرجّع الجولة…',
    'rounds.restored': 'رجعت، وجيت هب هيبني تاني.',
    'rounds.fail': 'مقدرتش أرجّع:',
    'dl.nextPh': 'عايز تضيف إيه في الجولة الجاية؟',
    'stage.project': 'كتابة مشروع Godot',
    'stage.check': 'فحص المشروع قبل الرفع',
    'stage.publish': 'رفع المشروع على جيت هب',
    'stage.build': 'جيت هب بيبني ملف الويندوز',
    'msg.building': 'جاري البناء على جيت هب… ممكن تاخد دقيقتين.',
    'msg.readyDl': 'خلصت. اللعبة جاهزة للتحميل.',
    'form.keys': 'مفاتيح الـ API بتاعتك',
    'form.keysHint': 'كل مفتاح بيتخزن في متصفحك، وبيتبعت للشركة صاحبة الموديل بس، من متصفحك مباشرة. مفيش سيرفر في النص. محتاج مفتاح واحد على الأقل.',
    'form.run': 'ابدأ البناء',
    'form.demo': 'تجربة بدون مفتاح',
    'form.stop': 'إيقاف',
    'prov.getKey': 'احصل على مفتاح',
    'prov.paste': 'الصق مفتاحك هنا',
    'prov.none': 'المفتاح ده مفيهوش موديلات',
    'prov.badKey': 'المفتاح مش صح',
    'prov.network': 'مشكلة اتصال',
    'prov.connectFirst': 'الصق مفتاح شركة واحدة على الأقل — Google Gemini عندها استخدام مجاني.',
    'prov.ready': 'جاهز',
    'prov.wait': 'بنجهّز الموديلات…',
    'run.title': 'جاري البناء',
    'run.log': 'السجل',
    'player.full': 'ملء الشاشة',
    'player.download': 'تحميل اللعبة',
    'player.code': 'الكود',
    'player.hint': 'اللعبة شغالة هنا. لو الأزرار مش بتشتغل، دوس جوه الإطار الأول.',
    'pub.btn': 'نزّلها على جيت هب بتاعك',
    'pub.token': 'اعمل توكن',
    'pub.needToken': 'الصق توكن جيت هب الأول (زرار «اعمل توكن» بيعمله في ثانية).',
    'pub.working': 'بنرفع اللعبة على حسابك…',
    'pub.step.repo': 'بنعمل الريبو…',
    'pub.step.game': 'بنرفع ملف اللعبة…',
    'pub.step.pages': 'بنشغّل اللينك…',
    'pub.done': 'اللعبة بقت على حسابك:',
    'pub.pages': 'اللينك بياخد دقيقة يشتغل',
    'pub.fail': 'مقدرتش أرفع:',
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
    'genre.strategy': 'استراتيجية',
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
    'stage.extend': 'إضافة طبقة أعمق للعبة',
    'stage.demo': 'تجربة محلية بدون مفتاح',
    'stage.ready': 'جاهزة للعب',
    'stage.failed': 'البناء وقف',
    'run.running': 'شغال',
    'run.seconds': 'ث',
    'run.tokens': 'حرف',
    'msg.needIdea': 'اكتب فكرة اللعبة الأول.',
    'msg.needProvider': 'وصّل مفتاح شركة واحدة على الأقل (زي Google Gemini أو Groq) الأول.',
    'msg.needRoles': 'في أدوار مش متظبطة:',
    'msg.ready': 'خلصت. اللعبة شغالة تحت 👇',
    'msg.failed': 'البناء وقف. شوف السجل تحت.',
    'msg.aborted': 'وقفت البناء.',
    'msg.repairRound': 'محاولة إصلاح',
    'msg.validOk': 'اللعبة اشتغلت من غير أخطاء',
    'msg.validBad': 'في أخطاء في التشغيل',
    'msg.demoNote': 'دي تجربة محلية بدون مفتاح: بتمشي بنفس الخطوات بالظبط على لعبة محفوظة، عشان تشوف الشكل قبل ما تحط مفتاحك.',
    'msg.demoDone': 'دي لعبة الديمو جاهزة. وصّل مفتاحك وابعت فكرتك عشان تعمل لعبتك.',
    'help.body': `
      <p><b>الفكرة:</b> بتكتب فكرة لعبتك ووصفها، وبتوصّل مفتاح الـ API بتاعك لكل شركة بتستخدمها (Google Gemini، OpenAI، Claude، DeepSeek، Groq…). كل مفتاح بيفضل في متصفحك وبيتبعت للشركة صاحبة الموديل بس.</p>
      <ol>
        <li><b>المنسّق</b> بيقرأ الفكرة، بيحلّلها، وبيوزّع الأدوار: موديل للقصة والتصميم، موديل للكود، موديل للفيزياء والمراجعة. كل دور تختاره من أي شركة وصّلتها.</li>
        <li><b>التصميم</b> بيطلع وثيقة تصميم فيها الفكرة والميكانيكا والفوز والخسارة وقائمة مهام مرتبة.</li>
        <li><b>الكود</b> بيكتب ملف واحد كامل بـ Three.js بيشتغل في المتصفح من غير أي تحميل.</li>
        <li><b>الفحص</b> بيشغّل اللعبة فعليًا في إطار مخفي، ويجمع أي خطأ، والمنسّق بيرجّع الخطأ للمبرمج لحد ما اللعبة تشتغل.</li>
        <li><b>المراجعة</b> بتراجع الفيزياء والتحكم والكاميرا، وبعدين تطلع اللعبة للعب والتحميل.</li>
      </ol>
      <p>كل مرحلة بتتحفظ، فتقدر ترجع لأي مشروع من الشمال.</p>
      <p><b>الخصوصية:</b> المفاتيح بتتخزن في متصفحك (localStorage) وبتتبعت للشركة صاحبة الموديل بس. الموقع ستاتيك بالكامل على GitHub Pages، مفيش سيرفر بيستقبل حاجة.</p>
      <p><b>التكلفة:</b> Gemini وGroq عندهم استخدام مجاني، فتقدر تبدأ بيهم من غير ما تدفع. الموقع نفسه مجاني بالكامل.</p>`
  },
  en: {
    'app.name': 'Build Your Game',
    'app.tagline': 'From idea to a playable game in the browser',
    'nav.help': 'How it works',
    'side.projects': 'My projects',
    'side.new': '+ New idea',
    'side.hint': 'Saved in this browser, and on the server too when you sign in.',
    'form.title': 'Your game idea',
    'form.idea': 'Name / one line',
    'form.ideaPh': 'e.g. a fighter jet defending a desert coast',
    'form.details': 'Description and details',
    'form.detailsPh': 'Everything you have in mind: what the player does, enemies, how you win and lose, the feel, colours, anything.',
    'form.genre': 'Genre',
    'form.scope': 'Scope',
    'form.gameLang': 'In-game text language',
    'form.models': 'Roles: which model does what (optional)',
    'form.refresh': 'Refresh models',
    'form.repairs': 'Repair attempts',
    'form.modelsHint': 'An orchestrator splits the work, a designer writes the story, a coder writes the code, a reviewer checks physics. You can mix models from different companies in one build.',
    'form.output': 'Output',
    'output.windows': 'Windows game (download)',
    'output.web': 'Browser game',
    'dl.button': 'Download the Windows game',
    'dl.next': 'Build more',
    'rounds.title': 'Saved rounds:',
    'rounds.restore': 'Restore this round',
    'rounds.working': 'Restoring…',
    'rounds.restored': 'Restored, GitHub is rebuilding.',
    'rounds.fail': 'Restore failed:',
    'dl.nextPh': 'What should the next round add?',
    'stage.project': 'Writing the Godot project',
    'stage.check': 'Checking the project before upload',
    'stage.publish': 'Publishing to GitHub',
    'stage.build': 'GitHub is building the Windows file',
    'msg.building': 'Building on GitHub… this takes a couple of minutes.',
    'msg.readyDl': 'Done. The game is ready to download.',
    'form.keys': 'Your API keys',
    'form.keysHint': 'Each key is stored in this browser and sent only to that company, straight from your tab. No server sits in the middle. One key is enough to start.',
    'form.run': 'Build it',
    'form.demo': 'Try without a key',
    'form.stop': 'Stop',
    'prov.getKey': 'Get a key',
    'prov.paste': 'Paste your key here',
    'prov.none': 'That key returned no models',
    'prov.badKey': 'That key was rejected',
    'prov.network': 'Network problem',
    'prov.connectFirst': 'Paste at least one key — Google Gemini has a free tier.',
    'prov.ready': 'Ready',
    'prov.wait': 'Loading models…',
    'run.title': 'Building',
    'run.log': 'Log',
    'player.full': 'Fullscreen',
    'player.download': 'Download game',
    'player.code': 'Code',
    'player.hint': 'The game runs right here. If keys do not respond, click inside the frame first.',
    'pub.btn': 'Publish to my GitHub',
    'pub.token': 'Create a token',
    'pub.needToken': 'Paste a GitHub token first (the button makes one in a second).',
    'pub.working': 'Publishing to your account…',
    'pub.step.repo': 'Creating the repository…',
    'pub.step.game': 'Uploading the game…',
    'pub.step.pages': 'Turning on the live link…',
    'pub.done': 'It is on your account:',
    'pub.pages': 'the link takes a minute',
    'pub.fail': 'Publishing failed:',
    'help.title': 'How it works',
    'help.privacy': 'Your keys and projects stay in your browser.',
    'foot.built': 'Open source on GitHub',
    'genre.auto': 'Let the orchestrator decide',
    'genre.action3d': '3D action (third person)',
    'genre.topdown': 'Top-down',
    'genre.shooter': 'Shooter / defence',
    'genre.racing': 'Racing',
    'genre.platformer': 'Platformer',
    'genre.puzzle': 'Puzzle',
    'genre.strategy': 'Strategy',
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
    'stage.extend': 'Adding one more layer of depth',
    'stage.demo': 'Local demo, no key',
    'stage.ready': 'Ready to play',
    'stage.failed': 'Build stopped',
    'run.running': 'running',
    'run.seconds': 's',
    'run.tokens': 'chars',
    'msg.needIdea': 'Write your game idea first.',
    'msg.needProvider': 'Connect at least one provider key first (Google Gemini or Groq have free tiers).',
    'msg.needRoles': 'Some roles are not set:',
    'msg.ready': 'Done. The game is below 👇',
    'msg.failed': 'The build stopped. See the log below.',
    'msg.aborted': 'Build stopped.',
    'msg.repairRound': 'Repair round',
    'msg.validOk': 'The game ran with no errors',
    'msg.validBad': 'Runtime errors found',
    'msg.demoNote': 'This is a local demo with no key: it runs the exact same steps on a saved game so you can see the shape of it before adding your key.',
    'msg.demoDone': 'That was the demo game. Connect your key and send your own idea to build yours.',
    'help.body': `
      <p><b>The idea:</b> you write your game idea and description, then connect your own API key for each company you use (Google Gemini, OpenAI, Claude, DeepSeek, Groq…). Each key stays in your browser and is sent only to that company.</p>
      <ol>
        <li><b>The orchestrator</b> reads the idea, analyses it and assigns roles: a model for story and design, a model for code, a model for physics and review. Each role can come from any provider you connected.</li>
        <li><b>Design</b> produces a game design document: concept, mechanics, win and lose conditions, and an ordered task list.</li>
        <li><b>Code</b> writes one complete Three.js file that runs in the browser with nothing to install.</li>
        <li><b>Validation</b> actually runs the game in a hidden frame, collects any error, and the orchestrator hands the error back to the coder until the game runs.</li>
        <li><b>Review</b> checks physics, controls and camera, then the game is ready to play and download.</li>
      </ol>
      <p>Every stage is saved, so you can reopen any project from the left.</p>
      <p><b>Privacy:</b> keys are stored in your browser (localStorage) and sent only to the provider that owns the model. The site is fully static on GitHub Pages; no server receives anything.</p>
      <p><b>Cost:</b> Gemini and Groq have free tiers, so you can start without paying. The site itself is free.</p>`
  }
};

let current = 'ar';
export function setLang(l) {
  current = STRINGS[l] ? l : 'ar';
  document.documentElement.lang = current;
  document.documentElement.dir = current === 'ar' ? 'rtl' : 'ltr';
  localStorage.setItem('aigs.lang', current);
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const v = t(el.dataset.i18n);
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
  const lb = document.querySelector('#langBtn');
  if (lb) lb.textContent = current === 'ar' ? 'EN' : 'ع';
  return current;
}
export function getLang() { return current; }
export function t(key) {
  return (STRINGS[current] && STRINGS[current][key]) || STRINGS.ar[key] || key;
}
export function initLang() {
  const saved = localStorage.getItem('aigs.lang');
  return setLang(saved || 'ar');
}
export function toggleLang() {
  return setLang(current === 'ar' ? 'en' : 'ar');
}

Object.assign(STRINGS.ar, {
  'stage.art': 'توليد صور الجرافيكس',
  'art.label': 'توليد صور للجرافيكس بالذكاء الاصطناعي',
  'art.ready': 'هيتولد ٤ صور (خلفية، أرضية، اللاعب، العدو) بمفتاحك، وبتتضاف للعبة.',
  'art.need': 'توليد الصور محتاج مفتاح Gemini أو OpenAI. من غير كده اللعبة بتترسم بالكود زي العادي.',
  'art.none': 'مفيش صور اتولدت',
  'acc.gh': 'ادخل بحساب GitHub بتاعك',
  'acc.ghWhy': 'بضغطة واحدة: بندخل بحسابك، ولعبتك بتتحفظ على مستودعاتك إنت.',
  'acc.ghOn': 'GitHub متوصل ✓ — النشر بيحصل على حسابك مباشرة.',
  'acc.ghOff': 'من غير GitHub: تقدر تلعب وتحمّل، بس مش هينشر على حسابك.',
  'acc.ghFail': 'ربط GitHub مظبطش:',
  'acc.why': 'سجّل دخولك عشان مشاريعك تتحفظ على السيرفر وتفتحها من أي جهاز.',
  'acc.email': 'الإيميل', 'acc.pass': 'كلمة السر',
  'acc.in': 'تسجيل الدخول', 'acc.up': 'حساب جديد', 'acc.out': 'خروج', 'acc.sync': 'مزامنة',
  'acc.signedIn': 'مسجّل دخول', 'acc.off': 'الحساب مش مفعّل على النسخة دي (محتاج مشروع Supabase).',
  'acc.syncing': 'بزامن...', 'acc.saved': 'محفوظ على السيرفر ✓', 'acc.pulled': 'تم سحب',
  'acc.err': 'مشكلة في المزامنة:', 'acc.need': 'اكتب الإيميل وكلمة السر.',
  'acc.confirm': 'اتعمل الحساب. لو الموقع طلب تأكيد إيميل، افتح الإيميل وفعّله وبعدين سجّل دخول.',
  'acc.wrong': 'الإيميل أو كلمة السر غلط.',
  'acc.local': 'محلي فقط'
});
Object.assign(STRINGS.en, {
  'stage.art': 'Generating game art',
  'art.label': 'Generate game graphics with AI',
  'art.ready': 'Four images (backdrop, ground, player, enemy) are drawn with your own key and added to the game.',
  'art.need': 'Image generation needs a Gemini or OpenAI key. Without one the game is drawn in code as before.',
  'art.none': 'no images generated',
  'acc.gh': 'Continue with GitHub',
  'acc.ghWhy': 'One click: you sign in, and your game is saved to your own repositories.',
  'acc.ghOn': 'GitHub connected ✓ — publishing goes straight to your account.',
  'acc.ghOff': 'No GitHub: you can still play and download, but not publish to your account.',
  'acc.ghFail': 'GitHub connect failed:',
  'acc.why': 'Sign in to keep your projects on the server and open them from any device.',
  'acc.email': 'Email', 'acc.pass': 'Password',
  'acc.in': 'Sign in', 'acc.up': 'Create account', 'acc.out': 'Sign out', 'acc.sync': 'Sync',
  'acc.signedIn': 'Signed in', 'acc.off': 'Accounts are not switched on in this copy yet (needs a Supabase project).',
  'acc.syncing': 'Syncing...', 'acc.saved': 'Saved to server ✓', 'acc.pulled': 'Pulled',
  'acc.err': 'Sync problem:', 'acc.need': 'Enter email and password.',
  'acc.confirm': 'Account created. If the site asks for email confirmation, confirm it then sign in.',
  'acc.wrong': 'Wrong email or password.',
  'acc.local': 'local only'
});
