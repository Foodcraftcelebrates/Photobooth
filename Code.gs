/**
 * Photo Booth backend for Google Drive
 * -------------------------------------
 * 1. Change KEY below to your own private passphrase (letters and numbers, at least 12 characters).
 * 2. Click Save, then Deploy > New deployment > Select type: Web app.
 *    Execute as: Me.  Who has access: Anyone.  Click Deploy and allow access.
 * 3. Copy the Web app URL. Paste it, with your passphrase, into the Studio's Connect panel.
 *
 * A "Photo Booth" folder is created in your Drive:
 *   Photo Booth/themes.json          your themes
 *   Photo Booth/Designs/             artwork you upload in the Studio
 *   Photo Booth/Strips/<Event name>/ every finished strip, saved the moment it is taken
 *   Photo Booth/Strips/<Event name>/Singles/  the single photos, if you turn that on in the booth
 *   Photo Booth/Strips/<Event name>/Print/    strips guests asked to print (the print station watches this)
 *   Photo Booth/Guests/<Event name>/          GIFs and strips for guests (QR downloads and "Send it to me" requests)
 *
 * After changing this script later: Deploy > Manage deployments > pencil icon > Version: New version > Deploy.
 */
const KEY = 'change-this-passphrase';
const ROOT_NAME = 'Photo Booth';

function doGet(e) { return run_((e && e.parameter) || {}); }

function doPost(e) {
  let p = {};
  try { p = JSON.parse(e.postData.contents); } catch (err) {}
  return run_(p);
}

function run_(p) {
  try {
    if (KEY === 'change-this-passphrase') return out_({ ok: false, error: 'Set your own KEY at the top of the script, then deploy a new version.' });
    if (p.action === 'guest') return out_(Object.assign({ ok: true }, guest_(p.id)));
    if (String(p.key || '') !== KEY) return out_({ ok: false, error: 'bad_key' });
    switch (p.action) {
      case 'ping':
        return out_({ ok: true, folder: root_().getUrl() });
      case 'getThemes':
        return out_({ ok: true, data: readThemes_() });
      case 'saveThemes':
        writeThemes_(p.data);
        return out_({ ok: true });
      case 'uploadAsset':
        return out_({ ok: true, id: saveFile_(sub_('Designs', root_()), p.name, p.mime, p.data).getId() });
      case 'getAsset':
      case 'getStrip':
        return out_({ ok: true, data: dataUrl_(p.id) });
      case 'uploadStrip': {
        let folder = eventFolder_(p.event);
        if (p.sub === 'singles') folder = sub_('Singles', folder);
        if (p.sub === 'print') folder = sub_('Print', folder);
        const f = saveFile_(folder, p.name, 'image/jpeg', p.data);
        return out_({ ok: true, id: f.getId(), url: f.getUrl() });
      }
      case 'listStrips': {
        let folder = eventFolder_(p.event);
        if (p.sub === 'print') folder = sub_('Print', folder);
        return out_({ ok: true, strips: listStrips_(folder, Number(p.since) || 0), folder: folder.getUrl() });
      }
      case 'uploadGuest': {
        const folder = sub_(clean_(p.event, 'Photo booth'), sub_('Guests', root_()));
        const strip = p.strip ? saveFile_(folder, p.name + '.jpg', 'image/jpeg', p.strip) : null;
        const gif = p.gif ? saveFile_(folder, p.name + '.gif', 'image/gif', p.gif) : null;
        const main = gif || strip;
        if (!main) throw new Error('Nothing to save.');
        const meta = { strip: gif && strip ? strip.getId() : '', nogif: !gif, title: String(p.title || '').slice(0, 80), date: String(p.date || '').slice(0, 80) };
        main.setDescription(JSON.stringify(Object.assign(meta, contact_(p))));
        return out_({ ok: true, id: main.getId() });
      }
      case 'setContact': {
        const f = guestFile_(p.id);
        f.setDescription(JSON.stringify(Object.assign(readMeta_(f), contact_(p))));
        return out_({ ok: true });
      }
      case 'markSent': {
        const f = guestFile_(p.id), meta = readMeta_(f);
        meta.sent = !!p.sent;
        f.setDescription(JSON.stringify(meta));
        return out_({ ok: true });
      }
      case 'listGuests':
        return out_({ ok: true, guests: listGuests_(p.event) });
      case 'guestThumb': {
        const meta = readMeta_(guestFile_(p.id));
        let data = '';
        const sid = meta.nogif ? p.id : meta.strip;
        if (sid) {
          const f = guestFile_(sid);
          try { const t = f.getThumbnail(); if (t) data = 'data:' + t.getContentType() + ';base64,' + Utilities.base64Encode(t.getBytes()); } catch (err) {}
          if (!data) data = dataUrl_(sid);
        }
        return out_({ ok: true, data });
      }
      default:
        return out_({ ok: false, error: 'unknown_action' });
    }
  } catch (err) {
    return out_({ ok: false, error: String((err && err.message) || err) });
  }
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function clean_(name, fallback) {
  const s = String(name || '').replace(/[\\/:*?"<>|#%]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  return s || fallback;
}

function root_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('rootId');
  if (id) {
    try {
      const f = DriveApp.getFolderById(id);
      if (!f.isTrashed()) return f;
    } catch (err) {}
  }
  const f = DriveApp.createFolder(ROOT_NAME);
  props.setProperty('rootId', f.getId());
  return f;
}

function sub_(name, parent) {
  const it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function eventFolder_(event) {
  return sub_(clean_(event, 'Photo booth'), sub_('Strips', root_()));
}

function readThemes_() {
  const it = root_().getFilesByName('themes.json');
  return it.hasNext() ? JSON.parse(it.next().getBlob().getDataAsString()) : null;
}

function writeThemes_(data) {
  if (!data || !Array.isArray(data.themes)) throw new Error('Nothing to save.');
  const text = JSON.stringify(data);
  const root = root_();
  const it = root.getFilesByName('themes.json');
  if (it.hasNext()) it.next().setContent(text);
  else root.createFile('themes.json', text, 'application/json');
}

function saveFile_(folder, name, mime, data) {
  const b64 = String(data || '').replace(/^data:[^,]*,/, '');
  if (!b64) throw new Error('Empty file.');
  const blob = Utilities.newBlob(Utilities.base64Decode(b64), mime || 'image/jpeg', clean_(name, 'photo.jpg'));
  return folder.createFile(blob);
}

function inside_(file, folder) {
  const rid = (folder || root_()).getId();
  let level = [file];
  for (let depth = 0; depth < 5 && level.length; depth++) {
    const next = [];
    for (const item of level) {
      const ps = item.getParents();
      while (ps.hasNext()) {
        const p = ps.next();
        if (p.getId() === rid) return true;
        next.push(p);
      }
    }
    level = next;
  }
  return false;
}

function dataUrl_(id, folder) {
  const file = DriveApp.getFileById(String(id || ''));
  if (!inside_(file, folder)) throw new Error('That file is not in the Photo Booth folder.');
  const blob = file.getBlob();
  return 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes());
}

// Public: a guest's phone opens this from the QR code. Only files inside Photo Booth/Guests are ever served.
function guest_(id) {
  if (!/^[\w-]{20,}$/.test(String(id || ''))) throw new Error('This link is not complete.');
  const guests = sub_('Guests', root_());
  const file = DriveApp.getFileById(id);
  if (!inside_(file, guests)) throw new Error('This photo is not available.');
  let meta = {};
  try { meta = JSON.parse(file.getDescription() || '{}'); } catch (err) {}
  if (meta.nogif) return { gif: '', strip: dataUrl_(id, guests), title: meta.title || '', date: meta.date || '' };
  return {
    gif: dataUrl_(id, guests),
    strip: meta.strip ? dataUrl_(meta.strip, guests) : '',
    title: meta.title || '',
    date: meta.date || ''
  };
}

function readMeta_(f) {
  try { return JSON.parse(f.getDescription() || '{}'); } catch (err) { return {}; }
}

function guestFile_(id) {
  const f = DriveApp.getFileById(String(id || ''));
  if (!inside_(f, sub_('Guests', root_()))) throw new Error('That file is not a guest photo.');
  return f;
}

// Contact details a guest typed at the booth so you can send their photos. Never returned by the public guest link.
function contact_(p) {
  if (!p.phone && !p.email) return {};
  return {
    guestName: String(p.guestName || '').slice(0, 60),
    phone: String(p.phone || '').replace(/[^\d]/g, '').slice(0, 16),
    email: String(p.email || '').slice(0, 120),
    wantsSend: true,
    sent: false,
    asked: Date.now()
  };
}

function listGuests_(event) {
  const folder = sub_(clean_(event, 'Photo booth'), sub_('Guests', root_()));
  const it = folder.getFiles(), out = [];
  while (it.hasNext()) {
    const f = it.next();
    if (f.isTrashed()) continue;
    const m = readMeta_(f);
    if (!m.wantsSend) continue;
    out.push({ id: f.getId(), created: f.getDateCreated().getTime(), guestName: m.guestName || '', phone: m.phone || '', email: m.email || '', sent: !!m.sent, title: m.title || '' });
  }
  out.sort(function (a, b) { return b.created - a.created; });
  return out.slice(0, 300);
}

function listStrips_(folder, since) {
  const it = since
    ? folder.searchFiles("modifiedDate > '" + new Date(since).toISOString() + "' and trashed = false")
    : folder.getFiles();
  const out = [];
  while (it.hasNext()) {
    const f = it.next();
    if (f.isTrashed()) continue;
    const t = f.getDateCreated().getTime();
    if (t > since) out.push({ id: f.getId(), name: f.getName(), created: t });
  }
  out.sort(function (a, b) { return b.created - a.created; });
  return out.slice(0, 40);
}
