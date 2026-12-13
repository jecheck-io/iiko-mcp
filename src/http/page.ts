import { randomBytes } from 'node:crypto';

export type Lang = 'ru' | 'en';

export function pickLang(acceptLanguage: string | undefined, forced?: string | null): Lang {
  if (forced === 'ru' || forced === 'en') return forced;
  const first = (acceptLanguage ?? '').toLowerCase();
  return /^(ru|uk|be|kk|ky|uz|tg|hy|ka|az)/.test(first) || /(^|,)\s*ru/.test(first) ? 'ru' : 'en';
}

const T = {
  ru: {
    title: 'Подключение iiko / Syrve',
    lead: 'Введите данные для входа — так же, как в iikoOffice или Syrve Office.',
    access: 'Доступ к отчётам получит',
    url: 'Адрес сервера iiko / Syrve',
    urlHint: 'Например, https://my-restaurant.iiko.it',
    login: 'Логин',
    password: 'Пароль',
    tz: 'Часовой пояс ресторана',
    submit: 'Подключить',
    readOnly: 'Только чтение: сервис не может ничего изменить в iiko.',
    store: 'Пароль не хранится у нас: после проверки он в зашифрованном виде остаётся только в токене подключения.',
    user: 'Лучше завести в iikoOffice или Syrve Office отдельного пользователя с правами только на отчёты.',
    open: 'Открытый код',
    by: 'Неофициальный проект jeCheck, не связан с iiko и Syrve.',
    errors: {
      bad_url: 'Не похоже на адрес сервера. Скопируйте его из окна входа iikoOffice или Syrve Office.',
      http: 'Нужен адрес с https://. Облачная версия не отправляет пароль по незащищённому соединению.',
      private: 'Это адрес внутренней сети — из интернета до него не достучаться. Для такого сервера используйте локальную версию (расширение для Claude Desktop).',
      auth_failed: 'iiko не принял логин или пароль.',
      no_licence_slots: 'Все подключения к API iiko сейчас заняты другими программами. Попробуйте через минуту.',
      no_api_licence: 'На этом сервере iiko нет лицензии на API. Обратитесь к дилеру iiko.',
      permission_denied: 'У пользователя iiko нет прав на отчёты.',
      network: 'Не удалось связаться с сервером iiko',
      timeout: 'Сервер iiko не ответил вовремя.',
      bad_response: 'По этому адресу отвечает не сервер iiko / Syrve. Проверьте адрес.',
      rate: 'Слишком много попыток. Подождите несколько минут.',
      required: 'Заполните адрес, логин и пароль.',
      other: 'Не получилось подключиться',
    } as Record<string, string>,
  },
  en: {
    title: 'Connect iiko / Syrve',
    lead: 'Enter your sign-in details — the same as in iikoOffice or Syrve Office.',
    access: 'Report access will be given to',
    url: 'iiko / Syrve server address',
    urlHint: 'For example, https://my-restaurant.iiko.it',
    login: 'Login',
    password: 'Password',
    tz: "Restaurant's time zone",
    submit: 'Connect',
    readOnly: 'Read-only: the service cannot change anything in iiko.',
    store: 'We do not store your password: after the check it stays, encrypted, only inside the connection token.',
    user: 'Better create a separate iikoOffice / Syrve Office user with report rights only.',
    open: 'Open source',
    by: 'Unofficial project by jeCheck, not affiliated with iiko or Syrve.',
    errors: {
      bad_url: 'This does not look like a server address. Copy it from the iikoOffice or Syrve Office sign-in window.',
      http: 'An https:// address is required. The cloud version never sends a password over an unencrypted connection.',
      private: 'This is a private network address, unreachable from the internet. Use the local version (Claude Desktop extension) for such a server.',
      auth_failed: 'iiko rejected the login or password.',
      no_licence_slots: 'All iiko API connections are busy right now. Try again in a minute.',
      no_api_licence: 'This iiko server has no API licence. Ask your iiko dealer.',
      permission_denied: 'The iiko user has no rights for reports.',
      network: 'Could not reach the iiko server',
      timeout: 'The iiko server did not answer in time.',
      bad_response: 'This address does not answer as an iiko / Syrve server. Check it.',
      rate: 'Too many attempts. Wait a few minutes.',
      required: 'Fill in the address, login and password.',
      other: 'Could not connect',
    } as Record<string, string>,
  },
};

export const errorText = (lang: Lang, code: string, detail?: string) => {
  const base = T[lang].errors[code] ?? T[lang].errors.other;
  return detail && (code === 'network' || code === 'other') ? `${base}: ${detail}` : base;
};

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const TIMEZONES = [
  'Europe/Kaliningrad', 'Europe/Moscow', 'Europe/Samara', 'Asia/Yekaterinburg', 'Asia/Omsk', 'Asia/Novosibirsk', 'Asia/Krasnoyarsk',
  'Asia/Irkutsk', 'Asia/Yakutsk', 'Asia/Vladivostok', 'Asia/Magadan', 'Asia/Kamchatka', 'Europe/Minsk', 'Europe/Kyiv',
  'Asia/Almaty', 'Asia/Aqtobe', 'Asia/Tashkent', 'Asia/Bishkek', 'Asia/Dushanbe', 'Asia/Tbilisi', 'Asia/Yerevan', 'Asia/Baku',
  'Europe/Belgrade', 'Europe/Berlin', 'Europe/London', 'Asia/Dubai', 'UTC',
];

const STYLE = `
*{box-sizing:border-box}body{margin:0;font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f5f6f8;color:#1c1f24}
main{max-width:440px;margin:6vh auto;padding:28px;background:#fff;border-radius:14px;box-shadow:0 1px 3px rgba(0,0,0,.08)}
h1{font-size:22px;margin:0 0 6px}p{margin:0 0 14px}.muted{color:#68707d;font-size:13px}
.who{background:#f0f4ff;border-radius:10px;padding:10px 12px;margin:0 0 18px;font-size:14px}.who b{font-size:15px}
label{display:block;font-weight:600;font-size:14px;margin:14px 0 5px}input,select{width:100%;padding:10px 12px;border:1px solid #cfd4dc;border-radius:8px;font:inherit}
input:focus,select:focus{outline:2px solid #3b6cf6;border-color:transparent}
button{margin-top:20px;width:100%;padding:12px;border:0;border-radius:8px;background:#1f5eff;color:#fff;font:600 15px system-ui;cursor:pointer}
button[disabled]{opacity:.6}.err{background:#fff1f0;color:#a8071a;border-radius:8px;padding:10px 12px;margin:0 0 14px;font-size:14px}
ul{padding-left:18px;margin:18px 0 0}li{margin:4px 0}footer{max-width:440px;margin:0 auto 6vh;padding:0 28px;font-size:12px;color:#8a919c}
footer a{color:inherit}`;

export interface LoginPageInput {
  lang: Lang;
  sealedRequest: string;
  audience: { name: string; host: string };
  error?: string;
  values?: { url?: string; login?: string; tz?: string };
  projectUrl: string;
}

/** Returns HTML and the CSP nonce it uses. */
export function loginPage(i: LoginPageInput): { html: string; nonce: string } {
  const t = T[i.lang];
  const nonce = randomBytes(16).toString('base64');
  const tz = i.values?.tz ?? '';
  const html = `<!doctype html><html lang="${i.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer"><title>${esc(t.title)}</title><style nonce="${nonce}">${STYLE}</style></head><body>
<main><h1>${esc(t.title)}</h1><p class="muted">${esc(t.lead)}</p>
<div class="who">${esc(t.access)}: <b>${esc(i.audience.name)}</b> <span class="muted">(${esc(i.audience.host)})</span></div>
${i.error ? `<div class="err" role="alert">${esc(i.error)}</div>` : ''}
<form method="post" action="/authorize" autocomplete="on" id="f">
<input type="hidden" name="req" value="${esc(i.sealedRequest)}"><input type="hidden" name="lang" value="${i.lang}">
<label for="url">${esc(t.url)}</label><input id="url" name="iiko_url" type="text" inputmode="url" required placeholder="https://my-restaurant.iiko.it" value="${esc(i.values?.url)}" autocomplete="url">
<div class="muted">${esc(t.urlHint)}</div>
<label for="login">${esc(t.login)}</label><input id="login" name="login" required autocomplete="username" value="${esc(i.values?.login)}">
<label for="password">${esc(t.password)}</label><input id="password" name="password" type="password" required autocomplete="current-password">
<label for="tz">${esc(t.tz)}</label><select id="tz" name="timezone">${TIMEZONES.map((z) => `<option${z === (tz || 'Europe/Moscow') ? ' selected' : ''}>${z}</option>`).join('')}</select>
<button type="submit" id="b">${esc(t.submit)}</button></form>
<ul class="muted"><li>${esc(t.readOnly)}</li><li>${esc(t.store)}</li><li>${esc(t.user)}</li></ul></main>
<footer>${esc(t.by)} · <a href="${esc(i.projectUrl)}" target="_blank" rel="noopener">${esc(t.open)}</a></footer>
<script nonce="${nonce}">(function(){var s=document.getElementById('tz');${tz ? '' : `try{var z=Intl.DateTimeFormat().resolvedOptions().timeZone;if(z){var o=[].find.call(s.options,function(x){return x.value===z});if(!o){o=new Option(z,z);s.add(o,0)}s.value=z}}catch(e){}`}
document.getElementById('f').addEventListener('submit',function(){var b=document.getElementById('b');setTimeout(function(){b.disabled=true;b.textContent='…'},0)})})();</script>
</body></html>`;
  return { html, nonce };
}

export function messagePage(lang: Lang, title: string, text: string): string {
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<style>${STYLE}</style></head><body><main><h1>${esc(title)}</h1><p>${esc(text)}</p></main></body></html>`;
}

export function landingPage(baseUrl: string, projectUrl: string): string {
  return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>iiko MCP</title>
<style>${STYLE}</style></head><body><main><h1>iiko MCP</h1>
<p>Подключите iiko или Syrve к Claude: спрашивайте о выручке, фудкосте, удалениях и кассовых сменах обычными словами.</p>
<p><b>Адрес коннектора:</b><br><code>${esc(baseUrl)}/mcp</code></p>
<p class="muted">Claude: Настройки → Коннекторы → Добавить свой коннектор. Только чтение, без регистрации.</p>
<p class="muted"><a href="https://jecheck.io/iiko-mcp">Инструкция</a> · <a href="${esc(projectUrl)}">открытый код</a> · неофициальный проект jeCheck</p></main></body></html>`;
}
