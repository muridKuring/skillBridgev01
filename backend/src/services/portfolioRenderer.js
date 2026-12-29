import { readFileSync } from 'node:fs';
import { parsePortfolioContentJson } from '../validators/portfolioSchema.js';
import {
    isValidEmailAddress,
    isValidHttpsUrl,
    isValidMailtoUrl,
} from '../validators/profileValidator.js';

const CSS_PATH = new URL('../templates/portfolio/template-portofolio-1.css', import.meta.url);
const PORTFOLIO_INLINE_CSS = readFileSync(CSS_PATH, 'utf-8')
    .replace(/<\/style/gi, '<\\/style')
    .trim();

const HTML_ESCAPE_MAP = Object.freeze({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
});

const CONTACT_AND_MEDIA_SCRIPT = `(function(){document.addEventListener('error',function(e){if(e.target&&e.target.tagName==='IMG'){e.target.remove();}},true);document.querySelectorAll('img').forEach(function(img){if(img.complete&&img.naturalWidth===0){img.remove();}});var form=document.querySelector('form[data-contact-email]');if(!form){return;}form.addEventListener('submit',function(e){e.preventDefault();var email=form.getAttribute('data-contact-email')||'';if(!email||/[\\s\\r\\n?#]/.test(email)){return;}var f=new FormData(form);var nama=String(f.get('nama')||'').trim();var subjek=String(f.get('subjek')||'').trim();var pesan=String(f.get('pesan')||'').trim();var body=nama?pesan+'\\n\\n'+nama:pesan;window.location.href='mailto:'+email+'?subject='+encodeURIComponent(subjek)+'&body='+encodeURIComponent(body);});})();`;

/**
* Meng-escape karakter HTML khusus dalam satu pass untuk mencegah XSS.
*/
export function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

function renderSafeLink(url, label) {
    const safeLabel = escapeHtml(label);
    if (isValidHttpsUrl(url)) {
        return `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${safeLabel}</a>`;
    }
    if (isValidMailtoUrl(url)) {
        return `<a href="${escapeHtml(url)}" rel="noopener noreferrer">${safeLabel}</a>`;
    }
    return '';
}

function renderSafeImage(src, alt, { className = '', lazy = false } = {}) {
    if (!isValidHttpsUrl(src)) return '';
    const attrs = [
        `src="${escapeHtml(src)}"`,
        `alt="${escapeHtml(alt)}"`,
        className ? `class="${escapeHtml(className)}"` : '',
        lazy ? 'loading="lazy"' : '',
        'referrerpolicy="no-referrer"',
    ].filter(Boolean);
    return `<img ${attrs.join(' ')} />`;
}

/**
* Merender content_json portofolio menjadi dokumen HTML5 mandiri (SSR deterministik)
* dengan inline CSS dari template-portofolio-1.css.
* Seluruh teks pengguna melalui escapeHtml dan seluruh URL diverifikasi ulang.
*/
export function renderPortfolioHtml(contentJson, { title = 'Portofolio' } = {}) {
    const data = parsePortfolioContentJson(contentJson);

    const first = data.name.split(/\s+/)[0] || data.name;
    const brandAccent = first.slice(0, 3);
    const pageTitle = data.name
        ? `${data.name} | Portofolio`
        : String(title || '').trim() || 'Portofolio';

    const photoHtml = renderSafeImage(data.photo, `Foto ${data.name}`, {
        className: 'photo',
    });

    const showAbout = Boolean(data.about || data.skills.length > 0);
    const validEmail = isValidEmailAddress(data.email) ? data.email : '';
    const renderedContacts = data.contacts
        .map((c) => renderSafeLink(c.url, c.label))
        .filter(Boolean);
    const showContact = Boolean(validEmail || renderedContacts.length > 0);

    const navMenuItems = [
        showAbout ? '<a href="#tentang">Tentang</a>' : '',
        data.services.length > 0 ? '<a href="#layanan">Layanan</a>' : '',
        data.projects.length > 0 ? '<a href="#karya">Karya</a>' : '',
    ]
        .filter(Boolean)
        .join('');

    const navHtml = `<nav aria-label="Navigasi utama"><div class="wrap bar"><b><span class="accent">${escapeHtml(brandAccent)}</span>${escapeHtml(data.name.slice(brandAccent.length))}</b><div class="menu">${navMenuItems}</div>${showContact ? '<a href="#kontak" class="btn light">Hubungi saya</a>' : ''}</div></nav>`;

    const heroActions = [
        showContact ? '<a href="#kontak" class="btn dark">Hubungi saya</a>' : '',
        data.projects.length > 0 ? '<a href="#karya" class="btn">Lihat karya</a>' : '',
    ]
        .filter(Boolean)
        .join('');

    const heroHtml = `<section id="beranda" class="hero"><div class="wrap"><div><h1>Halo<br />Saya <span class="accent">${escapeHtml(data.name)}</span><br />${escapeHtml(data.role)}</h1>${data.headline ? `<p>${escapeHtml(data.headline)}</p>` : ''}${heroActions ? `<div class="actions">${heroActions}</div>` : ''}</div>${photoHtml}</div></section>`;

    const aboutSkillsHtml =
        data.skills.length > 0
            ? `<ul class="skills">${data.skills.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ul>`
            : '';

    const aboutHtml = showAbout
        ? `<section id="tentang" class="about"><div class="wrap"><h2>Tentang <span class="accent">saya</span></h2><div class="about-copy">${data.about ? `<p>${escapeHtml(data.about)}</p>` : ''}${aboutSkillsHtml}</div></div></section>`
        : '';

    const servicesHtml =
        data.services.length > 0
            ? `<section id="layanan" class="list"><div class="wrap"><h2>Layanan <span class="accent">saya</span></h2><div class="grid">${data.services
                .map(
                    (s) =>
                        `<article><h3>${escapeHtml(s.name)}</h3>${s.detail ? `<p>${escapeHtml(s.detail)}</p>` : ''}${s.price ? `<strong class="accent">${escapeHtml(s.price)}</strong>` : ''}</article>`
                )
                .join('')}</div></div></section>`
            : '';

    const projectsHtml =
        data.projects.length > 0
            ? `<section id="karya" class="list"><div class="wrap"><h2>Karya <span class="accent">saya</span></h2><div class="grid">${data.projects
                .map((p) => {
                    const imgHtml = renderSafeImage(p.image, `Tampilan ${p.title}`, {
                        lazy: true,
                    });
                    const metaText = [p.role, p.year].filter(Boolean).join(' · ');
                    const metaHtml = metaText ? `<p class="meta">${escapeHtml(metaText)}</p>` : '';
                    const descHtml = p.description ? `<p>${escapeHtml(p.description)}</p>` : '';
                    const linkHtml = isValidHttpsUrl(p.link)
                        ? `<a href="${escapeHtml(p.link)}" target="_blank" rel="noopener noreferrer">Lihat proyek</a>`
                        : '';
                    return `<article>${imgHtml}<h3>${escapeHtml(p.title)}</h3>${metaHtml}${descHtml}${linkHtml}</article>`;
                })
                .join('')}</div></div></section>`
            : '';

    const contactBodyHtml = validEmail
        ? `<form data-contact-email="${escapeHtml(validEmail)}"><input name="nama" placeholder="Nama lengkap" aria-label="Nama lengkap" required /><input name="subjek" placeholder="Subjek" aria-label="Subjek" required /><textarea name="pesan" placeholder="Pesan" aria-label="Pesan" required></textarea><button type="submit" class="btn dark">Tulis email</button></form>`
        : '<p class="contact-note">Silakan pilih salah satu tautan kontak di bawah ini.</p>';

    const contactHtml = showContact
        ? `<section id="kontak" class="contact"><div class="wrap"><h2>Hubungi <span class="accent">saya</span></h2>${contactBodyHtml}</div></section>`
        : '';

    const footerHtml = `<footer>${renderedContacts.length > 0 ? `<div>${renderedContacts.join('')}</div>` : ''}<small>Dibuat dengan SkillBridge</small></footer>`;

    return [
        '<!doctype html>',
        '<html lang="id">',
        '<head>',
        '<meta charset="utf-8" />',
        '<meta name="viewport" content="width=device-width, initial-scale=1" />',
        `<title>${escapeHtml(pageTitle)}</title>`,
        '<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700&display=swap" rel="stylesheet" />',
        `<style>${PORTFOLIO_INLINE_CSS}</style>`,
        '</head>',
        '<body>',
        '<a class="skip-link" href="#konten-utama">Lewati ke konten utama</a>',
        navHtml,
        `<main id="konten-utama">${heroHtml}${aboutHtml}${servicesHtml}${projectsHtml}${contactHtml}</main>`,
        footerHtml,
        `<script>${CONTACT_AND_MEDIA_SCRIPT}</script>`,
        '</body>',
        '</html>',
    ].join('\n');
}