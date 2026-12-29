export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const pic = (s) => (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s || '') ? s : '');
export const web = (s) => { try { const u = new URL(s); return u.protocol === 'https:' ? u.href : ''; } catch { return ''; } };
/** Israeli or international phone to the digits WhatsApp expects, or '' */
export const wa = (p) => { const d = String(p || '').replace(/\D/g, ''); return d.length < 9 ? '' : d.startsWith('0') && !d.startsWith('00') ? '972' + d.slice(1) : d.replace(/^00/, ''); };

const P = {
  home: '<path d="M3 11 12 4l9 7M5.5 9.5V20h13V9.5M10 20v-6h4v6"/>', cup: '<path d="M5 5h14l-2 14H7zM5.8 10.5h12.4M9 2.5h6"/>', book: '<path d="M12 6c-2-1.6-5-2-9-2v14c4 0 7 .5 9 2 2-1.500 5-2 9-2V4c-4 0-7 .4-9 2zv14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.6-4.500 3.600-6.500 8-6.500s7.400 2 8 6.500"/>', heart: '<path d="M12 20S3.500 15 3.500 9A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8.500 2c0 6-8.500 11-8.500 11z"/>',
  time: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>', pin: '<path d="M12 21s-7-6.500-7-11.500a7 7 0 0 1 14 0C19 14.500 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.400"/>', people: '<circle cx="9" cy="8" r="3.300"/><path d="M2.500 19c.5-3.800 3-5.300 6.500-5.300s6 1.500 6.500 5.300M16 5a3.300 3.300 0 0 1 0 6.200M18 14c2.200.6 3.300 2.200 3.600 5"/>',
  food: '<path d="M4 13h16c0 4-3 7-8 7s-8-3-8-7zM8 9c0-2 2-2 2-4M13 9c0-2 2-2 2-4"/>', bag: '<path d="M5 8h14l1 12H4zM9 8V6a3 3 0 0 1 6 0v2"/>', share: '<circle cx="6" cy="12" r="2.500"/><circle cx="17" cy="6" r="2.500"/><circle cx="17" cy="18" r="2.500"/><path d="m8.300 10.800 6.500-3.600M8.300 13.200l6.500 3.600"/>',
  cal: '<rect x="4" y="5.500" width="16" height="15" rx="2"/><path d="M4 10h16M8.500 3v4M15.500 3v4"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', web: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m16.500 16.500 4.500 4.500"/>', filter: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2.200"/><circle cx="8" cy="17" r="2.200"/>',
  back: '<path d="m9 5 7 7-7 7"/>', next: '<path d="m15 5-7 7 7 7"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', minus: '<path d="M5 12h14"/>',
  bell: '<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15zM10 21h4"/>', lock: '<rect x="5" y="10.500" width="14" height="10" rx="2.500"/><path d="M8.500 10.500V7.500a3.500 3.500 0 0 1 7 0v3"/>', phone: '<path d="M6 3.500h3l1.500 4.500-2 1.500a12 12 0 0 0 6 6l1.500-2 4.500 1.500v3a2 2 0 0 1-2.200 2A17 17 0 0 1 4 5.700 2 2 0 0 1 6 3.500z"/>',
  edit: '<path d="m14 5.500 4.500 4.500L8.500 20H4v-4.500zM12 7.500l4.500 4.500"/>', copy: '<rect x="8.500" y="8.500" width="12" height="12" rx="2.500"/><path d="M15.500 8.500V6A2.500 2.500 0 0 0 13 3.500H6A2.500 2.500 0 0 0 3.500 6v7A2.500 2.500 0 0 0 6 15.500h2.500"/>', out: '<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l5 4-5 4M20 12H9"/>', trash: '<path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l1 13h9l1-13M10 11v5M14 11v5"/>',
  flag: '<path d="M6 21V4c4-2 7 2 12 0v9c-5 2-8-2-12 0"/>', shield: '<path d="M12 3 5 6v5.500c0 4.500 3 7.700 7 9.500 4-1.800 7-5 7-9.500V6zM9 12l2.200 2.200L15.200 10"/>', text: '<path d="M3.500 18 8 6.500 12.500 18M5 14.500h6M14.500 18l3-7.500 3 7.500M15.500 15.700h4"/>', moon: '<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500z"/>', doc: '<path d="M6 3.500h8l4.500 4.500v12.500H6zM14 3.500V8h4.500M9 12.500h6M9 16h6"/>',
  camera: '<path d="M4 8h3.500L9 5.500h6L16.500 8H20v11.500H4z"/><circle cx="12" cy="13.500" r="3.500"/>', chat: '<path d="M4 5h16v11.500h-8.500L7 20.500v-4H4z"/>', no: '<circle cx="12" cy="12" r="8.500"/><path d="m6 6 12 12"/>', nav: '<path d="M20 4 4 11l7 2 2 7z"/>', repeat: '<path d="M4 11a6 6 0 0 1 6-5.500h9M16 2.500l3 3-3 3M20 13a6 6 0 0 1-6 5.500H5M8 21.500l-3-3 3-3"/>' };
export const icon = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;

/** Shrinks a chosen picture (a file, or a data URL) to a JPEG data URL of at most `max` characters. */
export async function shrink(file, side, max) {
  const own = typeof file !== 'string', url = own ? URL.createObjectURL(file) : file, im = new Image();
  try {
    im.src = url; await im.decode();
    for (let s = side, q = 0.8; ; q -= 0.14) {
      if (q < 0.4) { q = 0.7; s *= 0.7; }
      const k = Math.min(1, s / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.max(1, im.width * k); c.height = Math.max(1, im.height * k);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
      const d = c.toDataURL('image/jpeg', q); if (d.length <= max) return d;
    }
  } finally { if (own) URL.revokeObjectURL(url); }
}
