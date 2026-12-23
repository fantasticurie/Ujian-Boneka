import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, FieldValue, FieldPath } from 'firebase-admin/firestore';
import webpush from 'web-push';

// GANTI dengan Public Key yang sama seperti di push.js
const VAPID_PUBLIC_KEY = 'BCyl4OM0r0YtV0Deb7sdg9WGF4UyU1bvT-c10b71HKS_rPIQpY2YJdxNYgrqtlq4SCCpknJm4x9HFbszPziV-Wc';

initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
webpush.setVapidDetails('https://github.com', VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY.trim());

const db = getFirestore();
const now = Date.now();
const snap = await db.collection('push').get();

for (const doc of snap.docs) {
  const { subs = {}, items = [], sent = [] } = doc.data();
  const keyOf = (i) => `${i.id}@${i.triggerMs}`;
  // Yang waktunya sudah tiba (maksimal telat 6 jam) dan belum pernah dikirim
  const due = items.filter((i) => i.triggerMs <= now && i.triggerMs > now - 6 * 3600000 && !sent.includes(keyOf(i)));
  const berhasil = [];

  for (const item of due) {
    for (const [key, sub] of Object.entries(subs)) {
      try {
        await webpush.sendNotification(sub, JSON.stringify(item), { TTL: 21600, urgency: 'high' });
        berhasil.push(keyOf(item));
      } catch (e) {
        console.log('Gagal kirim, status:', e.statusCode);
        if (e.statusCode === 404 || e.statusCode === 410) {
          await doc.ref.update(new FieldPath('subs', key), FieldValue.delete());
          delete subs[key];
        }
      }
    }
  }

  if (berhasil.length) {
    await doc.ref.update({ sent: [...new Set([...sent, ...berhasil])].slice(-500) });
  }
  console.log(`Jadwal: ${items.length}, HP terdaftar: ${Object.keys(subs).length}, terkirim: ${new Set(berhasil).size}`);
}
if (snap.empty) console.log('Belum ada HP yang terdaftar.');
