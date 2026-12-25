// Rieltor bot — 3 til (uz/ru/en). t(lang,key,vars) + til aniqlash + byudjet formatlagich
// + mijoz/rieltor manuallari. Barcha foydalanuvchiga ko'rinadigan matn shu yerda.

import { areaText, type AreaInput } from "./aus-area";

export type Lang = "uz" | "ru" | "en";
export const LANGS: Lang[] = ["uz", "ru", "en"];

// Telegram language_code'dan til aniqlash (ru* → ru, en* → en, aks holda uz)
export function pickLang(code?: string | null): Lang {
    const c = (code || "").toLowerCase();
    if (c.startsWith("ru")) return "ru";
    if (c.startsWith("en")) return "en";
    return "uz";
}
export function asLang(v?: string | null): Lang {
    return v === "ru" || v === "en" ? v : "uz";
}
export function langLabel(l: Lang): string {
    return l === "ru" ? "🇷🇺 Русский" : l === "en" ? "🇬🇧 English" : "🇺🇿 O'zbekcha";
}

// ── Tuman ro'yxati (barcha til uchun lotin nomlar — joy nomlari) ──
export const DISTRICTS: string[] = [
    "Chilonzor", "Yunusobod", "Mirzo Ulug'bek", "Yashnobod", "Sergeli", "Yakkasaroy",
    "Shayxontohur", "Olmazor", "Uchtepa", "Bektemir", "Mirobod", "Yangihayot", "Toshkent viloyati",
];

// ── Byudjet oraliqlari: "<valyuta>:<deal>" → [min,max][] (max=0 → yuqori chegara yo'q) ──
export const BUDGET_RANGES: Record<string, [number, number][]> = {
    "so'm:SALE": [[0, 500_000_000], [500_000_000, 900_000_000], [900_000_000, 1_500_000_000], [1_500_000_000, 0]],
    "so'm:RENT": [[0, 3_000_000], [3_000_000, 5_000_000], [5_000_000, 8_000_000], [8_000_000, 0]],
    "y.e:SALE": [[0, 40_000], [40_000, 70_000], [70_000, 120_000], [120_000, 0]],
    "y.e:RENT": [[0, 300], [300, 500], [500, 800], [800, 0]],
};
function trim0(n: number): string { return String(Math.round(n * 10) / 10); }
function fmtAmount(v: number, cur: string, lang: Lang): string {
    if (cur === "y.e") {
        if (v >= 1000) return lang === "en" ? `${trim0(v / 1000)}k` : lang === "ru" ? `${trim0(v / 1000)} тыс` : `${trim0(v / 1000)} ming`;
        return String(v);
    }
    // so'm
    if (v >= 1_000_000_000) return lang === "en" ? `${trim0(v / 1e9)}B` : lang === "ru" ? `${trim0(v / 1e9)} млрд` : `${trim0(v / 1e9)} mlrd`;
    if (v >= 1_000_000) return lang === "en" ? `${trim0(v / 1e6)}M` : lang === "ru" ? `${trim0(v / 1e6)} млн` : `${trim0(v / 1e6)} mln`;
    return v.toLocaleString("en-US").replace(/,/g, " ");
}
export function budgetLabel(lang: Lang, cur: string, min: number, max: number): string {
    if (min === 0 && max > 0) return lang === "ru" ? `до ${fmtAmount(max, cur, lang)}` : lang === "en" ? `up to ${fmtAmount(max, cur, lang)}` : `${fmtAmount(max, cur, lang)} gacha`;
    if (min > 0 && max === 0) return lang === "ru" ? `от ${fmtAmount(min, cur, lang)}` : lang === "en" ? `${fmtAmount(min, cur, lang)}+` : `${fmtAmount(min, cur, lang)} dan ortiq`;
    return `${fmtAmount(min, cur, lang)}–${fmtAmount(max, cur, lang)}`;
}

// ── Lug'at ──
type Dict = Record<string, string>;

const UZ: Dict = {
    "any": "Farqi yo'q",
    "ai.off": "AI hozir mavjud emas. Keyinroq urining.",
    "err": "⚠️ Xatolik. Birozdan so'ng qayta urining.",
    "lang.ask": "🌐 Tilni tanlang:",
    "lang.changed": "✅ Til o'zgartirildi: O'zbekcha",
    // client welcome
    "c.welcome":
        "🏘 <b>Assalomu alaykum!</b>\nMen ko'chmas mulk yordamchisiman.\n\n" +
        "• <b>Uy qidiryapsizmi?</b> Shunchaki yozing — masalan «Chilonzorda 2 xonali kvartira, 500 mln gacha». Yoki tugmalar bilan: /qidirish\n" +
        "• <b>Mulkingizni sotmoqchi/ijaraga bermoqchimisiz?</b> Yozing — masalan «Yunusobodda uy sotaman, 90 ming $, 4 xona».\n\n" +
        "Yetmagan ma'lumotni o'zim so'rab olaman. Mos variant chiqsa — rieltorimiz siz bilan bog'lanadi.\n\n" +
        "🌐 Til: /til · ❓ Yordam: /yordam",
    "c.help":
        "❓ <b>Yordam</b>\n\n" +
        "• Uy qidirsangiz — erkin yozing yoki /qidirish (tugmalar).\n" +
        "• Mulk sotmoqchi bo'lsangiz — erkin yozing (masalan «uy sotaman…»).\n" +
        "• /obunam — so'rovingizni ko'rish/o'zgartirish.\n" +
        "• /til — tilni o'zgartirish.",
    // subscribe flow
    "sub.q.type": "Qanday mulk kerak?",
    "t.kvartira": "🏢 Kvartira", "t.uy": "🏠 Uy/Hovli", "t.tijorat": "🏬 Tijorat", "t.yer": "🏞 Yer",
    "sub.q.deal": "Sotib olmoqchimisiz yoki ijaraga?",
    "deal.buy": "🏷 Sotib olaman", "deal.rent": "🔑 Ijaraga olaman",
    "sub.q.cur": "Valyuta qaysi?",
    "cur.som": "so'm", "cur.ye": "y.e ($)",
    "sub.q.district": "Qaysi tuman?",
    "sub.q.budget": "Byudjetingiz qancha?",
    "sub.q.rooms": "Necha xonali?",
    "sub.ready.toast": "Obuna tayyor ✅",
    "sub.summary.title": "✅ <b>Obuna tayyor!</b> Talabingizga mos yangi e'lon chiqsa — rieltorimiz sizga yuboradi.",
    "f.type": "Mulk turi", "f.deal": "Maqsad", "f.district": "Tuman", "f.budget": "Byudjet", "f.rooms": "Xona",
    "val.buy": "sotib olaman", "val.rent": "ijaraga olaman",
    "btn.edit": "✏️ O'zgartirish", "btn.stop": "🔕 To'xtatish", "btn.resume": "🔔 Davom ettirish",
    "sub.stopped.toast": "To'xtatildi", "sub.resumed.toast": "Davom ettirildi",
    "sub.stopped.note": "🔕 <i>Obuna to'xtatilgan.</i>",
    "sub.stopped.msg": "🔕 Obuna to'xtatildi. /resume bilan qayta yoqasiz.",
    "sub.resumed.msg": "🔔 Obuna davom etmoqda.",
    "sub.none": "Hali so'rovingiz yo'q. Uy qidirsangiz — shunchaki yozing yoki /qidirish bosing.",
    "myid": "Sizning Telegram ID: <code>{id}</code>",
    "relay.ok": "✅ Xabaringiz rieltorga yetkazildi. Tez orada bog'lanishadi.",
    "relay.hdr": "📩 <b>Mijoz xabari</b>",
    // buyer-facing listing
    "bl.title": "🏘 <b>Sizning talabingizga mos e'lon</b>",
    "bl.cta": "Qiziqsangiz shu yerga <b>«Ha»</b> deb yozing — rieltorimiz siz bilan bog'lanadi.",
    "unit.room": "xona", "unit.sotix": "sotix", "unit.month": "/oy", "tag.rent": "ijara",
    // AI intake
    "intake.ai.off": "Hozircha tugmalar bilan davom etamiz. /qidirish bosing.",
    "intake.saved.buyer": "✅ So'rovingiz saqlandi! Mos e'lon chiqsa — rieltorimiz yuboradi. /obunam bilan ko'rasiz.",
    "intake.saved.seller": "✅ E'loningiz qabul qilindi! Rieltorimiz ko'rib chiqadi va kerak bo'lsa bog'lanadi. Rahmat!",
    "intake.need.price": "Iltimos, hech bo'lmasa narx yoki byudjetni ayting (masalan «500 mln» yoki «40 ming $»).",
    "intake.seller.notify": "🆕 <b>Yangi e'lon (mijozdan)</b>\n{line}{phone}\n<code>chat {id}</code>",
    "draft.title": "✍️ Murojaat loyihasi", "draft.copy": "Nusxalab yuboring yoki tasdiqlang:",
    "draft.approved": "Tasdiqlandi — mijozga yuboring", "draft.cancelled": "Bekor qilindi",
    "draft.writing": "Yozyapman…", "draft.rewriting": "Qayta yozyapman…", "notfound": "Topilmadi",
    "draft.tpl": "Assalomu alaykum{name}. Siz uy qidirayotgan edingiz. Mos variant chiqdi: {listing}. Ko'rishni xohlaysizmi? Qulay vaqtingizni ayting.",
    "bs.already": "Allaqachon yuborilgan", "bs.nosub": "Mijoz obuna emas", "bs.sent": "Mijozga yuborildi ✅",
    // realtor
    "r.report.header": "🏘 <b>Rieltor hisoboti — {today}</b>",
    "r.new.header": "🆕 <b>Yangi mos e'lonlar</b> — {now}",
    "r.import.header": "🆕 <b>Yangi import — {today}</b>",
    "r.c.sale": "Sotuv", "r.c.buyer": "Xaridor", "r.c.match": "Mos juftlik", "r.c.listing": "Mos e'lon",
    "r.freshness": "🕐 Data yangilangan: {time}",
    "r.stale": "⚠️ <b>DATA ESKIRGAN</b> — oxirgi yangilanish {h} soat oldin.",
    "r.none": "Mos juftlik topilmadi.",
    "r.active": "Faol mos: <b>{n}</b> — eng yaxshisi {k} ta:",
    "r.active.none": "Faol mos juftlik yo'q (hammasi yopilgan/rad etilgan).",
    "r.more": "…va yana {n} ta mos e'lon.",
    "lbl.seller": "Sotuvchi", "lbl.buyer": "Xaridor", "lbl.match": "Mos", "lbl.status": "Holat",
    "lbl.budget": "byudjet", "lbl.anon.buyer": "xaridor", "lbl.prop": "mulk", "lbl.floor": "qavat",
    "st.NEW": "🆕 Yangi", "st.CONTACTED": "📞 Bog'lanildi", "st.VIEWING": "👁 Ko'rsatuv", "st.DEAL": "🤝 Kelishildi", "st.CLOSED": "✅ Yopildi", "st.DEAD": "❌ Mos emas",
    "b.contacted": "📞 Bog'landim", "b.viewing": "👁 Ko'rsatuv", "b.deal": "🤝 Kelishildi", "b.closed": "✅ Yopildi", "b.dead": "❌ Mos emas",
    "b.draft": "✍️ Murojaat yoz", "b.send": "📨 Mijozga yubor", "b.sent": "✅ Mijozga yuborilgan",
    "b.allow": "✅ Ruxsat (yuboraman)", "b.rewrite": "🔄 Qayta yoz", "b.cancel": "❌ Bekor",
    "b.photos": "🖼 Rasmlar", "b.location": "📍 Lokatsiya",
    "photos.none": "Bu uy uchun rasm yo'q.", "loc.none": "Bu uy uchun joylashuv yo'q.", "loc.route": "🗺 Xaritada ochish",
    "pipe.title": "📋 <b>Faol bitimlar: {n}</b>", "pipe.none": "📋 Faol bitim yo'q. /report dan mos juftlik tanlab, tugma bilan belgilang.",
    "sellers.none": "🏠 Sotuvchi (e'lon) yo'q. Kunlik yig'ish 09:00da avtomatik ishlaydi.",
    "sellers.head": "🏠 <b>Sotuvchilar (e'lonlar): {total} ta</b> — so'nggi {n}:",
    "buyers.none": "👤 Xaridor yo'q.",
    "buyers.head": "👤 <b>Xaridorlar: {total} ta</b>:",
    "stats": "📊 Hozirgi snapshot — Sotuv: <b>{s}</b> · Xaridor: <b>{b}</b>",
    "r.welcome": "🏘 <b>Rieltor bot</b>\n\nAsosiy buyruqlar:\n/report — mos juftliklar (tugmali kartalar)\n/bitimlar — faol bitimlar\n/yangilash — hozir yangi ma'lumot\n/sellers · /buyers · /stats\n/til — tilni o'zgartirish\n/qollanma — to'liq qo'llanma\n\n📄 CSV (sotuv yoki xaridor) yuboring — darhol mos juftliklar chiqadi.\n💬 Savol yozsangiz — AI joriy data ustida javob beradi.",
    "r.admin.extra": "\n\n👑 <b>Admin</b>\n/rieltorlar — ro'yxat\n/rieltor_qoshish ID Ism — qo'shish\n/rieltor_chiqar ID — chiqarish\n/sozlash — menyularni yangilash",
    "r.menus.done": "✅ Menyular yangilandi (uz/ru/en).",
    "csv.only": "Faqat CSV fayl qabul qilinadi (sotuv yoki xaridor).",
    "csv.dl.fail": "Faylni yuklab bo'lmadi, qayta urining.",
    "csv.unknown": "CSV turini aniqlab bo'lmadi. Sarlavhada 'narx' (sotuv) yoki 'byudjet_min' (xaridor) bo'lishi kerak.",
    "csv.sale": "sotuv e'loni", "csv.buyer": "xaridor so'rovi",
    "csv.ok": "✅ Import tayyor: <b>{n}</b> ta {label} yangilandi. Mos juftliklar hisoboti tayyorlanmoqda…",
    "refresh.start": "🔄 Yangi ma'lumot yig'ilyapti… (bir daqiqagacha)",
    "refresh.none": "✅ Yangilandi — yangi e'lon, xaridor yoki narx o'zgarishi yo'q.",
    "refresh.header": "🆕 <b>Yangilandi</b> — {nl} yangi · {nb} xaridor · {nd} narx tushdi",
    "refresh.nomatch": "✅ Yangilandi — {nl} yangi e'lon · {nb} yangi xaridor · {nd} narx tushdi. Yangi mos juftlik yo'q.",
    "refresh.err": "⚠️ Yangilashda xato bo'ldi. Birozdan so'ng qayta urining.",
    "ai.route.off": "AI hozir mavjud emas. /report yoki /stats dan foydalaning.",
    "ai.noanswer": "Javob topilmadi.",
    // commands (menu panel)
    "cmd.start": "Boshlash", "cmd.til": "Til", "cmd.qidirish": "Tugmalar bilan uy qidirish", "cmd.obunam": "Mening so'rovim", "cmd.yordam": "Yordam",
    "cmd.report": "Mos juftliklar", "cmd.bitimlar": "Faol bitimlar", "cmd.yangilash": "Yangi ma'lumot", "cmd.sellers": "Sotuvchilar", "cmd.buyers": "Xaridorlar", "cmd.stats": "Statistika", "cmd.qollanma": "Qo'llanma",
    "cmd.rieltorlar": "Rieltorlar ro'yxati", "cmd.rieltor_qoshish": "Rieltor qo'shish", "cmd.rieltor_chiqar": "Rieltor chiqarish", "cmd.sozlash": "Menyularni yangilash",
    // ── Mijoz menejeri → Bitim rieltori (jamoa oqimi) ──
    "cmd.yangi_mijoz": "Yangi mijoz qo'shish",
    "mgr.new.btn": "Yangi mijoz",
    "mgr.q.type": "🆕 <b>Yangi mijoz</b>\nQanday mulk kerak?",
    "mgr.q.deal": "Sotib oladimi yoki ijaraga?",
    "mgr.q.cur": "Valyuta qaysi?",
    "mgr.q.district": "Qaysi tuman?",
    "mgr.q.budget": "Byudjeti qancha?",
    "mgr.q.rooms": "Necha xonali?",
    "mgr.q.name": "👤 Mijozning ism-familiyasini yozing:",
    "mgr.q.phone": "📞 Mijozning telefon raqamini yozing:",
    "mgr.buy": "Sotib oladi", "mgr.rent": "Ijaraga oladi",
    "mgr.skip": "O'tkazib yuborish",
    "mgr.use.buttons": "Iltimos, yuqoridagi tugmalardan birini tanlang (yoki /bekor).",
    "mgr.expired": "Sessiya tugadi. /yangi_mijoz bilan qaytadan boshlang.",
    "mgr.cancelled": "❌ Bekor qilindi.",
    "mgr.saved": "✅ <b>Bitim rieltoriga yuborildi.</b>\n🔍 {n} ta mos uy topildi.",
    "mgr.card.title": "Yangi mijoz",
    "mgr.findhouses": "Mos uylarni ko'rish",
    "mgr.matches.header": "<b>Mos uylar</b>",
    "mgr.nomatch": "Hozircha mos uy topilmadi. Baza yangilangach qayta tekshiring.",
};

const RU: Dict = {
    "any": "Не важно",
    "ai.off": "ИИ сейчас недоступен. Попробуйте позже.",
    "err": "⚠️ Ошибка. Повторите чуть позже.",
    "lang.ask": "🌐 Выберите язык:",
    "lang.changed": "✅ Язык изменён: Русский",
    "c.welcome":
        "🏘 <b>Здравствуйте!</b>\nЯ помощник по недвижимости.\n\n" +
        "• <b>Ищете жильё?</b> Просто напишите — например «2-комнатная в Чиланзаре, до 500 млн». Или кнопками: /qidirish\n" +
        "• <b>Хотите продать/сдать недвижимость?</b> Напишите — например «Продаю дом в Юнусабаде, 90 тыс $, 4 комнаты».\n\n" +
        "Недостающее уточню сам. Появится подходящий вариант — риелтор свяжется с вами.\n\n" +
        "🌐 Язык: /til · ❓ Помощь: /yordam",
    "c.help":
        "❓ <b>Помощь</b>\n\n" +
        "• Ищете жильё — напишите свободно или /qidirish (кнопки).\n" +
        "• Продаёте недвижимость — напишите свободно (например «продаю дом…»).\n" +
        "• /obunam — посмотреть/изменить запрос.\n" +
        "• /til — сменить язык.",
    "sub.q.type": "Какая недвижимость нужна?",
    "t.kvartira": "🏢 Квартира", "t.uy": "🏠 Дом", "t.tijorat": "🏬 Коммерция", "t.yer": "🏞 Участок",
    "sub.q.deal": "Купить или арендовать?",
    "deal.buy": "🏷 Куплю", "deal.rent": "🔑 Арендую",
    "sub.q.cur": "Валюта?",
    "cur.som": "сум", "cur.ye": "у.е ($)",
    "sub.q.district": "Какой район?",
    "sub.q.budget": "Какой бюджет?",
    "sub.q.rooms": "Сколько комнат?",
    "sub.ready.toast": "Подписка готова ✅",
    "sub.summary.title": "✅ <b>Готово!</b> Появится подходящее объявление — риелтор отправит вам.",
    "f.type": "Тип", "f.deal": "Цель", "f.district": "Район", "f.budget": "Бюджет", "f.rooms": "Комнат",
    "val.buy": "купить", "val.rent": "арендовать",
    "btn.edit": "✏️ Изменить", "btn.stop": "🔕 Отключить", "btn.resume": "🔔 Возобновить",
    "sub.stopped.toast": "Отключено", "sub.resumed.toast": "Возобновлено",
    "sub.stopped.note": "🔕 <i>Подписка отключена.</i>",
    "sub.stopped.msg": "🔕 Подписка отключена. Включить снова — /resume.",
    "sub.resumed.msg": "🔔 Подписка активна.",
    "sub.none": "Запроса пока нет. Ищете жильё — просто напишите или /qidirish.",
    "myid": "Ваш Telegram ID: <code>{id}</code>",
    "relay.ok": "✅ Сообщение передано риелтору. Скоро свяжутся.",
    "relay.hdr": "📩 <b>Сообщение клиента</b>",
    "bl.title": "🏘 <b>Подходящее объявление для вас</b>",
    "bl.cta": "Если интересно — напишите сюда <b>«Да»</b>, риелтор свяжется с вами.",
    "unit.room": "комн.", "unit.sotix": "сот.", "unit.month": "/мес", "tag.rent": "аренда",
    "intake.ai.off": "Пока продолжим кнопками. Нажмите /qidirish.",
    "intake.saved.buyer": "✅ Запрос сохранён! Появится подходящее — риелтор отправит. Посмотреть: /obunam.",
    "intake.saved.seller": "✅ Объявление принято! Риелтор рассмотрит и при необходимости свяжется. Спасибо!",
    "intake.need.price": "Укажите, пожалуйста, хотя бы цену или бюджет (например «500 млн» или «40 тыс $»).",
    "intake.seller.notify": "🆕 <b>Новое объявление (от клиента)</b>\n{line}{phone}\n<code>chat {id}</code>",
    "draft.title": "✍️ Черновик обращения", "draft.copy": "Скопируйте и отправьте или подтвердите:",
    "draft.approved": "Подтверждено — отправьте клиенту", "draft.cancelled": "Отменено",
    "draft.writing": "Пишу…", "draft.rewriting": "Переписываю…", "notfound": "Не найдено",
    "draft.tpl": "Здравствуйте{name}. Вы искали жильё. Появился подходящий вариант: {listing}. Хотите посмотреть? Напишите удобное время.",
    "bs.already": "Уже отправлено", "bs.nosub": "Клиент не подписан", "bs.sent": "Отправлено клиенту ✅",
    "r.report.header": "🏘 <b>Отчёт риелтора — {today}</b>",
    "r.new.header": "🆕 <b>Новые совпадения</b> — {now}",
    "r.import.header": "🆕 <b>Новый импорт — {today}</b>",
    "r.c.sale": "Продажа", "r.c.buyer": "Покупатели", "r.c.match": "Совпадений", "r.c.listing": "Объявлений",
    "r.freshness": "🕐 Данные обновлены: {time}",
    "r.stale": "⚠️ <b>ДАННЫЕ УСТАРЕЛИ</b> — обновлено {h} ч назад.",
    "r.none": "Совпадений не найдено.",
    "r.active": "Активных совпадений: <b>{n}</b> — лучшие {k}:",
    "r.active.none": "Активных совпадений нет (все закрыты/отклонены).",
    "r.more": "…и ещё {n} объявлений.",
    "lbl.seller": "Продавец", "lbl.buyer": "Покупатель", "lbl.match": "Совпадение", "lbl.status": "Статус",
    "lbl.budget": "бюджет", "lbl.anon.buyer": "покупатель", "lbl.prop": "объект", "lbl.floor": "этаж",
    "st.NEW": "🆕 Новый", "st.CONTACTED": "📞 Связались", "st.VIEWING": "👁 Показ", "st.DEAL": "🤝 Договорились", "st.CLOSED": "✅ Закрыто", "st.DEAD": "❌ Не подошло",
    "b.contacted": "📞 Связался", "b.viewing": "👁 Показ", "b.deal": "🤝 Договорились", "b.closed": "✅ Закрыто", "b.dead": "❌ Не подошло",
    "b.draft": "✍️ Написать обращение", "b.send": "📨 Отправить клиенту", "b.sent": "✅ Отправлено клиенту",
    "b.allow": "✅ Разрешить (отправлю)", "b.rewrite": "🔄 Переписать", "b.cancel": "❌ Отмена",
    "b.photos": "🖼 Фото", "b.location": "📍 Локация",
    "photos.none": "Для этого объекта нет фото.", "loc.none": "Для этого объекта нет локации.", "loc.route": "🗺 Открыть на карте",
    "pipe.title": "📋 <b>Активные сделки: {n}</b>", "pipe.none": "📋 Активных сделок нет. Выберите совпадение в /report и отметьте кнопкой.",
    "sellers.none": "🏠 Продавцов (объявлений) нет. Ежедневный сбор в 09:00.",
    "sellers.head": "🏠 <b>Продавцы (объявления): {total}</b> — последние {n}:",
    "buyers.none": "👤 Покупателей нет.",
    "buyers.head": "👤 <b>Покупатели: {total}</b>:",
    "stats": "📊 Сейчас — Продажа: <b>{s}</b> · Покупатели: <b>{b}</b>",
    "r.welcome": "🏘 <b>Бот риелтора</b>\n\nОсновные команды:\n/report — совпадения (карточки с кнопками)\n/bitimlar — активные сделки\n/yangilash — обновить данные сейчас\n/sellers · /buyers · /stats\n/til — сменить язык\n/qollanma — полная инструкция\n\n📄 Пришлите CSV (продажи или покупатели) — сразу покажу совпадения.\n💬 Задайте вопрос — AI ответит по текущим данным.",
    "r.admin.extra": "\n\n👑 <b>Админ</b>\n/rieltorlar — список\n/rieltor_qoshish ID Имя — добавить\n/rieltor_chiqar ID — удалить\n/sozlash — обновить меню",
    "r.menus.done": "✅ Меню обновлены (uz/ru/en).",
    "csv.only": "Принимается только CSV (продажи или покупатели).",
    "csv.dl.fail": "Не удалось загрузить файл, попробуйте снова.",
    "csv.unknown": "Не удалось определить тип CSV. В заголовке должно быть 'narx' (продажи) или 'byudjet_min' (покупатели).",
    "csv.sale": "объявл. о продаже", "csv.buyer": "запрос покупателя",
    "csv.ok": "✅ Импорт готов: обновлено <b>{n}</b> ({label}). Готовлю отчёт о совпадениях…",
    "refresh.start": "🔄 Собираю новые данные… (до минуты)",
    "refresh.none": "✅ Обновлено — новых объявлений, покупателей и изменений цен нет.",
    "refresh.header": "🆕 <b>Обновлено</b> — {nl} новых · {nb} покупателей · {nd} снижение цены",
    "refresh.nomatch": "✅ Обновлено — {nl} новых объявл. · {nb} новых покупателей · {nd} снижение цены. Новых совпадений нет.",
    "refresh.err": "⚠️ Ошибка обновления. Попробуйте позже.",
    "ai.route.off": "AI сейчас недоступен. Используйте /report или /stats.",
    "ai.noanswer": "Ответ не найден.",
    "cmd.start": "Начать", "cmd.til": "Язык", "cmd.qidirish": "Поиск жилья кнопками", "cmd.obunam": "Мой запрос", "cmd.yordam": "Помощь",
    "cmd.report": "Совпадения", "cmd.bitimlar": "Активные сделки", "cmd.yangilash": "Обновить данные", "cmd.sellers": "Продавцы", "cmd.buyers": "Покупатели", "cmd.stats": "Статистика", "cmd.qollanma": "Инструкция",
    "cmd.rieltorlar": "Список риелторов", "cmd.rieltor_qoshish": "Добавить риелтора", "cmd.rieltor_chiqar": "Удалить риелтора", "cmd.sozlash": "Обновить меню",
    "cmd.yangi_mijoz": "Добавить клиента",
    "mgr.new.btn": "Новый клиент",
    "mgr.q.type": "🆕 <b>Новый клиент</b>\nКакая недвижимость нужна?",
    "mgr.q.deal": "Купить или арендовать?",
    "mgr.q.cur": "Валюта?",
    "mgr.q.district": "Какой район?",
    "mgr.q.budget": "Какой бюджет?",
    "mgr.q.rooms": "Сколько комнат?",
    "mgr.q.name": "👤 Напишите имя и фамилию клиента:",
    "mgr.q.phone": "📞 Напишите номер телефона клиента:",
    "mgr.buy": "Купит", "mgr.rent": "Арендует",
    "mgr.skip": "Пропустить",
    "mgr.use.buttons": "Пожалуйста, выберите кнопку выше (или /bekor).",
    "mgr.expired": "Сессия завершена. Начните заново: /yangi_mijoz.",
    "mgr.cancelled": "❌ Отменено.",
    "mgr.saved": "✅ <b>Отправлено риелтору по сделкам.</b>\n🔍 Найдено подходящих: {n}.",
    "mgr.card.title": "Новый клиент",
    "mgr.findhouses": "Показать подходящие",
    "mgr.matches.header": "<b>Подходящие объекты</b>",
    "mgr.nomatch": "Пока нет подходящих. Проверьте после обновления базы.",
};

const EN: Dict = {
    "any": "Any",
    "ai.off": "AI is unavailable right now. Try later.",
    "err": "⚠️ Error. Please try again shortly.",
    "lang.ask": "🌐 Choose your language:",
    "lang.changed": "✅ Language changed: English",
    "c.welcome":
        "🏘 <b>Hello!</b>\nI'm a real-estate assistant.\n\n" +
        "• <b>Looking for a home?</b> Just type — e.g. \"2-room flat in Chilanzar, up to 500M\". Or use buttons: /qidirish\n" +
        "• <b>Want to sell/rent out your property?</b> Type it — e.g. \"Selling a house in Yunusabad, $90k, 4 rooms\".\n\n" +
        "I'll ask for anything missing. When a match appears, our realtor will contact you.\n\n" +
        "🌐 Language: /til · ❓ Help: /yordam",
    "c.help":
        "❓ <b>Help</b>\n\n" +
        "• Looking for a home — type freely or /qidirish (buttons).\n" +
        "• Selling property — type freely (e.g. \"selling a house…\").\n" +
        "• /obunam — view/change your request.\n" +
        "• /til — change language.",
    "sub.q.type": "What type of property?",
    "t.kvartira": "🏢 Apartment", "t.uy": "🏠 House", "t.tijorat": "🏬 Commercial", "t.yer": "🏞 Land",
    "sub.q.deal": "Buy or rent?",
    "deal.buy": "🏷 Buy", "deal.rent": "🔑 Rent",
    "sub.q.cur": "Currency?",
    "cur.som": "UZS", "cur.ye": "USD ($)",
    "sub.q.district": "Which district?",
    "sub.q.budget": "Your budget?",
    "sub.q.rooms": "How many rooms?",
    "sub.ready.toast": "Subscribed ✅",
    "sub.summary.title": "✅ <b>All set!</b> When a matching listing appears, our realtor will send it to you.",
    "f.type": "Type", "f.deal": "Goal", "f.district": "District", "f.budget": "Budget", "f.rooms": "Rooms",
    "val.buy": "buy", "val.rent": "rent",
    "btn.edit": "✏️ Edit", "btn.stop": "🔕 Pause", "btn.resume": "🔔 Resume",
    "sub.stopped.toast": "Paused", "sub.resumed.toast": "Resumed",
    "sub.stopped.note": "🔕 <i>Subscription paused.</i>",
    "sub.stopped.msg": "🔕 Subscription paused. Resume with /resume.",
    "sub.resumed.msg": "🔔 Subscription active.",
    "sub.none": "No request yet. Looking for a home — just type or press /qidirish.",
    "myid": "Your Telegram ID: <code>{id}</code>",
    "relay.ok": "✅ Your message was delivered to the realtor. They'll contact you soon.",
    "relay.hdr": "📩 <b>Client message</b>",
    "bl.title": "🏘 <b>A listing that matches your request</b>",
    "bl.cta": "If interested, reply <b>\"Yes\"</b> here — our realtor will contact you.",
    "unit.room": "rooms", "unit.sotix": "sotix", "unit.month": "/mo", "tag.rent": "rent",
    "intake.ai.off": "Let's continue with buttons for now. Press /qidirish.",
    "intake.saved.buyer": "✅ Your request is saved! When a match appears, our realtor will send it. See /obunam.",
    "intake.saved.seller": "✅ Your listing is received! Our realtor will review it and contact you if needed. Thanks!",
    "intake.need.price": "Please tell me at least a price or budget (e.g. \"500M\" or \"$40k\").",
    "intake.seller.notify": "🆕 <b>New listing (from a client)</b>\n{line}{phone}\n<code>chat {id}</code>",
    "draft.title": "✍️ Message draft", "draft.copy": "Copy & send, or confirm:",
    "draft.approved": "Approved — send to client", "draft.cancelled": "Cancelled",
    "draft.writing": "Writing…", "draft.rewriting": "Rewriting…", "notfound": "Not found",
    "draft.tpl": "Hello{name}. You were looking for a home. A matching option appeared: {listing}. Would you like to view it? Let me know a convenient time.",
    "bs.already": "Already sent", "bs.nosub": "Client not subscribed", "bs.sent": "Sent to client ✅",
    "r.report.header": "🏘 <b>Realtor report — {today}</b>",
    "r.new.header": "🆕 <b>New matches</b> — {now}",
    "r.import.header": "🆕 <b>New import — {today}</b>",
    "r.c.sale": "Listings", "r.c.buyer": "Buyers", "r.c.match": "Matches", "r.c.listing": "Matched",
    "r.freshness": "🕐 Data updated: {time}",
    "r.stale": "⚠️ <b>DATA STALE</b> — last update {h}h ago.",
    "r.none": "No matches found.",
    "r.active": "Active matches: <b>{n}</b> — top {k}:",
    "r.active.none": "No active matches (all closed/rejected).",
    "r.more": "…and {n} more matched listings.",
    "lbl.seller": "Seller", "lbl.buyer": "Buyer", "lbl.match": "Match", "lbl.status": "Status",
    "lbl.budget": "budget", "lbl.anon.buyer": "buyer", "lbl.prop": "property", "lbl.floor": "floor",
    "st.NEW": "🆕 New", "st.CONTACTED": "📞 Contacted", "st.VIEWING": "👁 Viewing", "st.DEAL": "🤝 Agreed", "st.CLOSED": "✅ Closed", "st.DEAD": "❌ Not a fit",
    "b.contacted": "📞 Contacted", "b.viewing": "👁 Viewing", "b.deal": "🤝 Agreed", "b.closed": "✅ Closed", "b.dead": "❌ Not a fit",
    "b.draft": "✍️ Write message", "b.send": "📨 Send to client", "b.sent": "✅ Sent to client",
    "b.allow": "✅ Allow (I'll send)", "b.rewrite": "🔄 Rewrite", "b.cancel": "❌ Cancel",
    "b.photos": "🖼 Photos", "b.location": "📍 Location",
    "photos.none": "No photos for this listing.", "loc.none": "No location for this listing.", "loc.route": "🗺 Open in Maps",
    "pipe.title": "📋 <b>Active deals: {n}</b>", "pipe.none": "📋 No active deals. Pick a match in /report and tag it with a button.",
    "sellers.none": "🏠 No sellers (listings). Daily collection runs at 09:00.",
    "sellers.head": "🏠 <b>Sellers (listings): {total}</b> — latest {n}:",
    "buyers.none": "👤 No buyers.",
    "buyers.head": "👤 <b>Buyers: {total}</b>:",
    "stats": "📊 Now — Listings: <b>{s}</b> · Buyers: <b>{b}</b>",
    "r.welcome": "🏘 <b>Realtor bot</b>\n\nMain commands:\n/report — matches (cards with buttons)\n/bitimlar — active deals\n/yangilash — refresh data now\n/sellers · /buyers · /stats\n/til — change language\n/qollanma — full guide\n\n📄 Send a CSV (listings or buyers) — matches appear instantly.\n💬 Ask a question — AI answers over current data.",
    "r.admin.extra": "\n\n👑 <b>Admin</b>\n/rieltorlar — list\n/rieltor_qoshish ID Name — add\n/rieltor_chiqar ID — remove\n/sozlash — refresh menus",
    "r.menus.done": "✅ Menus refreshed (uz/ru/en).",
    "csv.only": "Only CSV files are accepted (listings or buyers).",
    "csv.dl.fail": "Couldn't download the file, try again.",
    "csv.unknown": "Couldn't detect the CSV type. The header must contain 'narx' (listings) or 'byudjet_min' (buyers).",
    "csv.sale": "listing", "csv.buyer": "buyer request",
    "csv.ok": "✅ Import done: <b>{n}</b> {label} updated. Preparing the matches report…",
    "refresh.start": "🔄 Gathering new data… (up to a minute)",
    "refresh.none": "✅ Updated — no new listings, buyers or price changes.",
    "refresh.header": "🆕 <b>Updated</b> — {nl} new · {nb} buyers · {nd} price drops",
    "refresh.nomatch": "✅ Updated — {nl} new listings · {nb} new buyers · {nd} price drops. No new matches.",
    "refresh.err": "⚠️ Update failed. Try again shortly.",
    "ai.route.off": "AI is unavailable now. Use /report or /stats.",
    "ai.noanswer": "No answer found.",
    "cmd.start": "Start", "cmd.til": "Language", "cmd.qidirish": "Find a home (buttons)", "cmd.obunam": "My request", "cmd.yordam": "Help",
    "cmd.report": "Matches", "cmd.bitimlar": "Active deals", "cmd.yangilash": "Refresh data", "cmd.sellers": "Sellers", "cmd.buyers": "Buyers", "cmd.stats": "Stats", "cmd.qollanma": "Guide",
    "cmd.rieltorlar": "Realtors list", "cmd.rieltor_qoshish": "Add realtor", "cmd.rieltor_chiqar": "Remove realtor", "cmd.sozlash": "Refresh menus",
    "cmd.yangi_mijoz": "Add client",
    "mgr.new.btn": "New client",
    "mgr.q.type": "🆕 <b>New client</b>\nWhat type of property?",
    "mgr.q.deal": "Buy or rent?",
    "mgr.q.cur": "Currency?",
    "mgr.q.district": "Which district?",
    "mgr.q.budget": "Budget?",
    "mgr.q.rooms": "How many rooms?",
    "mgr.q.name": "👤 Type the client's full name:",
    "mgr.q.phone": "📞 Type the client's phone number:",
    "mgr.buy": "Buying", "mgr.rent": "Renting",
    "mgr.skip": "Skip",
    "mgr.use.buttons": "Please choose a button above (or /bekor).",
    "mgr.expired": "Session expired. Start again: /yangi_mijoz.",
    "mgr.cancelled": "❌ Cancelled.",
    "mgr.saved": "✅ <b>Sent to the deal realtor.</b>\n🔍 {n} matching listings found.",
    "mgr.card.title": "New client",
    "mgr.findhouses": "Show matches",
    "mgr.matches.header": "<b>Matching listings</b>",
    "mgr.nomatch": "No matches yet. Check again after the database updates.",
};

const D: Record<Lang, Dict> = { uz: UZ, ru: RU, en: EN };

export function t(lang: Lang, key: string, vars?: Record<string, string | number>): string {
    let s = D[lang]?.[key] ?? UZ[key] ?? key;
    if (vars) for (const k of Object.keys(vars)) s = s.split(`{${k}}`).join(String(vars[k]));
    return s;
}

// ── Manuallar ──
const SEP = "━━━━━━━━━━━━━━━";

export function clientManual(lang: Lang): string {
    if (lang === "ru") {
        return [
            "📖 <b>Инструкция для клиента</b>",
            "",
            "Этот бот помогает найти жильё или разместить своё объявление. Пишите свободно — я пойму.",
            SEP,
            "<b>1. ИЩЕТЕ ЖИЛЬЁ?</b>",
            "Просто напишите, что нужно: «2-комнатная в Чиланзаре до 500 млн» или «дом в аренду, Юнусабад, до 5 млн/мес».",
            "Чего не хватит — я уточню. Появится подходящее — риелтор отправит его вам, и свяжется.",
            "Можно и кнопками: /qidirish",
            SEP,
            "<b>2. ПРОДАЁТЕ / СДАЁТЕ?</b>",
            "Опишите объект свободно: «продаю дом в Юнусабаде, 90 тыс $, 4 комнаты, 200 м²» или «сдаю участок, 3 млн/мес».",
            "Нужна хотя бы цена. Остальное уточню. Риелтор рассмотрит и при необходимости свяжется.",
            SEP,
            "<b>3. КОМАНДЫ</b>",
            "/obunam — посмотреть/изменить запрос",
            "/til — сменить язык (🇺🇿/🇷🇺/🇬🇧)",
            "/yordam — эта справка",
            SEP,
            "<b>4. ВАЖНО</b>",
            "• Вашу заявку видит только риелтор. Никому больше данные не передаются.",
            "• Чтобы приостановить уведомления — /obunam → «Отключить».",
        ].join("\n");
    }
    if (lang === "en") {
        return [
            "📖 <b>Client guide</b>",
            "",
            "This bot helps you find a home or post your own listing. Just write naturally — I'll understand.",
            SEP,
            "<b>1. LOOKING FOR A HOME?</b>",
            "Just type what you need: \"2-room flat in Chilanzar up to 500M\" or \"house for rent, Yunusabad, up to 5M/mo\".",
            "I'll ask for anything missing. When a match appears, the realtor sends it to you and gets in touch.",
            "You can also use buttons: /qidirish",
            SEP,
            "<b>2. SELLING / RENTING OUT?</b>",
            "Describe it freely: \"selling a house in Yunusabad, $90k, 4 rooms, 200 m²\" or \"renting out land, 3M/mo\".",
            "A price is required; I'll ask for the rest. A realtor reviews it and contacts you if needed.",
            SEP,
            "<b>3. COMMANDS</b>",
            "/obunam — view/change your request",
            "/til — change language (🇺🇿/🇷🇺/🇬🇧)",
            "/yordam — this guide",
            SEP,
            "<b>4. GOOD TO KNOW</b>",
            "• Only the realtor sees your request. Your data isn't shared with anyone else.",
            "• To pause notifications — /obunam → \"Pause\".",
        ].join("\n");
    }
    return [
        "📖 <b>Mijoz uchun qo'llanma</b>",
        "",
        "Bu bot sizga uy topishga yoki o'z e'loningizni joylashtirishga yordam beradi. Erkin yozing — men tushunaman.",
        SEP,
        "<b>1. UY QIDIRYAPSIZMI?</b>",
        "Kerakli narsani shunchaki yozing: «Chilonzorda 2 xonali kvartira 500 mln gacha» yoki «ijaraga uy, Yunusobod, 5 mln/oygacha».",
        "Yetmagan ma'lumotni o'zim so'rayman. Mos variant chiqsa — rieltor sizga yuboradi va bog'lanadi.",
        "Tugmalar bilan ham bo'ladi: /qidirish",
        SEP,
        "<b>2. SOTYAPSIZMI / IJARAGA BERYAPSIZMI?</b>",
        "Obyektni erkin tasvirlang: «Yunusobodda uy sotaman, 90 ming $, 4 xona, 200 m²» yoki «yer ijaraga beraman, 3 mln/oy».",
        "Hech bo'lmasa narx kerak. Qolganini so'rayman. Rieltor ko'rib chiqadi va kerak bo'lsa bog'lanadi.",
        SEP,
        "<b>3. BUYRUQLAR</b>",
        "/obunam — so'rovingizni ko'rish/o'zgartirish",
        "/til — tilni o'zgartirish (🇺🇿/🇷🇺/🇬🇧)",
        "/yordam — shu qo'llanma",
        SEP,
        "<b>4. MUHIM</b>",
        "• So'rovingizni faqat rieltor ko'radi. Ma'lumotlaringiz birovga berilmaydi.",
        "• Bildirishnomalarni to'xtatish — /obunam → «To'xtatish».",
    ].join("\n");
}

export function realtorManual(lang: Lang): string {
    if (lang === "ru") {
        return [
            "📖 <b>Инструкция риелтора</b>",
            "",
            "Бот подбирает объявления Joymee.uz под ваших покупателей. Каждый день в <b>09:00</b> новые совпадения приходят сами.",
            SEP,
            "<b>1. КОМАНДЫ</b>",
            "/report — все текущие совпадения (карточки с кнопками)",
            "/bitimlar — ваши активные сделки",
            "/yangilash — собрать новые объявления прямо сейчас",
            "/sellers — продавцы (объявления)",
            "/buyers — покупатели",
            "/stats — сколько объявлений и покупателей",
            "/qollanma — эта инструкция · /til — язык",
            SEP,
            "<b>2. КАРТОЧКА СОВПАДЕНИЯ</b>",
            "Каждая карточка = одно объявление + подходящий покупатель.",
            "🏢 квартира · 🏠 дом · 🏬 коммерция · 🏞 участок · 🔑 аренда (без значка = продажа)",
            "📉 <s>старая цена</s> — цена снижена · 📞 нажмите на телефон — скопируется",
            "🟢 полное совпадение · 🟡 хорошее · 🔵 частичное",
            SEP,
            "<b>3. КНОПКИ КАРТОЧКИ</b>",
            "📞 Связался · 👁 Показ · 🤝 Договорились · ✅ Закрыто · ❌ Не подошло",
            "✍️ Написать обращение — ИИ составит текст; вы «Разрешить / Переписать / Отмена».",
            "📨 Отправить клиенту — если покупатель подписан в боте, объявление уйдёт ему (без телефона продавца).",
            "«Закрыто» или «Не подошло» убирают пару из будущих отчётов.",
            SEP,
            "<b>4. АКТИВНЫЕ СДЕЛКИ (/bitimlar)</b>",
            "Показывает пары в статусах Связались / Показ / Договорились.",
            SEP,
            "<b>5. СВОИ ПОКУПАТЕЛИ (CSV)</b>",
            "Пришлите CSV в чат — бот прочитает и сразу выдаст совпадения. Старый CSV заменяется (клиенты из бота и Joymee не трогаются).",
            "Колонки: <code>ismi, telefon, byudjet_min, byudjet_max, valyuta, tuman, xonalar, mulk_turi, maydon_min, maydon_max, izoh</code>",
            SEP,
            "<b>6. ЧТО ОТСЛЕЖИВАЕТ БОТ</b>",
            "Продажа · Аренда (🔑) · Ташкент город + область · Снижение цены (📉)",
            SEP,
            "<b>СОВЕТ</b>",
            "Задайте боту вопрос — ИИ ответит по текущим данным. Новые совпадения приходят в 09:00; быстрее — /yangilash.",
        ].join("\n");
    }
    if (lang === "en") {
        return [
            "📖 <b>Realtor guide</b>",
            "",
            "The bot matches Joymee.uz listings to your buyers. Every day at <b>09:00</b> new matches arrive automatically.",
            SEP,
            "<b>1. COMMANDS</b>",
            "/report — all current matches (cards with buttons)",
            "/bitimlar — your active deals",
            "/yangilash — fetch new listings right now",
            "/sellers — sellers (listings)",
            "/buyers — buyers",
            "/stats — how many listings and buyers",
            "/qollanma — this guide · /til — language",
            SEP,
            "<b>2. MATCH CARD</b>",
            "Each card = one listing + a matching buyer.",
            "🏢 apartment · 🏠 house · 🏬 commercial · 🏞 land · 🔑 rent (no icon = sale)",
            "📉 <s>old price</s> — price dropped · 📞 tap the phone — it copies",
            "🟢 full match · 🟡 good · 🔵 partial",
            SEP,
            "<b>3. CARD BUTTONS</b>",
            "📞 Contacted · 👁 Viewing · 🤝 Agreed · ✅ Closed · ❌ Not a fit",
            "✍️ Write message — AI drafts text; you choose Allow / Rewrite / Cancel.",
            "📨 Send to client — if the buyer is subscribed in the bot, the listing goes to them (no seller phone).",
            "\"Closed\" or \"Not a fit\" remove the pair from future reports.",
            SEP,
            "<b>4. ACTIVE DEALS (/bitimlar)</b>",
            "Shows pairs in Contacted / Viewing / Agreed.",
            SEP,
            "<b>5. YOUR OWN BUYERS (CSV)</b>",
            "Send a CSV to the chat — the bot reads it and returns matches at once. The old CSV is replaced (bot & Joymee buyers are untouched).",
            "Columns: <code>ismi, telefon, byudjet_min, byudjet_max, valyuta, tuman, xonalar, mulk_turi, maydon_min, maydon_max, izoh</code>",
            SEP,
            "<b>6. WHAT THE BOT TRACKS</b>",
            "Sale · Rent (🔑) · Tashkent city + region · Price drops (📉)",
            SEP,
            "<b>TIP</b>",
            "Ask the bot a question — AI answers from current data. New matches arrive at 09:00; faster — /yangilash.",
        ].join("\n");
    }
    // uz
    return [
        "📖 <b>Rieltor uchun qo'llanma</b>",
        "",
        "Bot Joymee.uz e'lonlarini sizning xaridorlaringizga moslashtiradi. Har kuni <b>09:00</b>da yangi mos juftliklar o'zi keladi.",
        SEP,
        "<b>1. BUYRUQLAR</b>",
        "/report — hozirgi barcha mos juftliklar (tugmali kartalar)",
        "/bitimlar — faol bitimlaringiz",
        "/yangilash — hoziroq yangi e'lon tortib olish",
        "/sellers — sotuvchilar (e'lonlar)",
        "/buyers — xaridorlar",
        "/stats — nechta e'lon va xaridor",
        "/qollanma — shu qo'llanma · /til — til",
        SEP,
        "<b>2. MOS JUFTLIK KARTASI</b>",
        "Har karta = bitta e'lon + unga mos xaridor.",
        "🏢 kvartira · 🏠 uy · 🏬 tijorat · 🏞 yer · 🔑 ijara (belgisiz = sotuv)",
        "📉 <s>eski narx</s> — narx tushgan · 📞 telefonga bossangiz — nusxalanadi",
        "🟢 to'liq mos · 🟡 yaxshi · 🔵 qisman",
        SEP,
        "<b>3. KARTA TUGMALARI</b>",
        "📞 Bog'landim · 👁 Ko'rsatuv · 🤝 Kelishildi · ✅ Yopildi · ❌ Mos emas",
        "✍️ Murojaat yoz — AI matn tayyorlaydi; siz «Ruxsat / Qayta yoz / Bekor».",
        "📨 Mijozga yubor — xaridor botda obuna bo'lsa, e'lon unga ketadi (sotuvchi telefonisiz).",
        "«Yopildi» yoki «Mos emas» — juftlik keyingi hisobotlarda ko'rinmaydi.",
        SEP,
        "<b>4. FAOL BITIMLAR (/bitimlar)</b>",
        "Bog'lanilgan / Ko'rsatuv / Kelishilgan bosqichidagi juftliklar.",
        SEP,
        "<b>5. O'Z XARIDORLARINGIZ (CSV)</b>",
        "CSV faylni shu chatga tashlang — bot o'qiydi va darhol mos juftlik qaytaradi. Eski CSV almashadi (bot va Joymee xaridorlariga tegmaydi).",
        "Ustunlar: <code>ismi, telefon, byudjet_min, byudjet_max, valyuta, tuman, xonalar, mulk_turi, maydon_min, maydon_max, izoh</code>",
        SEP,
        "<b>6. BOT NIMANI KUZATADI</b>",
        "Sotuv · Ijara (🔑) · Toshkent shahri + viloyati · Narx tushishi (📉)",
        SEP,
        "<b>MASLAHAT</b>",
        "Botga savol yozsangiz — AI joriy ma'lumot ustida javob beradi. Yangi mos juftliklar 09:00da keladi; tezroq — /yangilash.",
    ].join("\n");
}

/** Bot xabarlarida e'lon maydoni: "400 m² · 4 sotix" (Joymee hovlilarda areaM2 = sotix). */
export function listingAreaBit(lang: Lang, l: AreaInput): string | null {
    return areaText(l, t(lang, "unit.sotix"));
}
