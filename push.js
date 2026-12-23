// Menghubungkan planner ke notifikasi server (tidak mengubah tampilan)
(() => {
  // GANTI dengan Public Key dari Firebase (Web Push certificates)
  const VAPID_PUBLIC_KEY = 'BCyl4OM0r0YtV0Deb7sdg9WGF4UyU1bvT-c10b71HKS_rPIQpY2YJdxNYgrqtlq4SCCpknJm4x9HFbszPziV-Wc';

  let timer = null;
  let sudahInfo = false;

  const toBytes = (s) => {
    const b = atob((s + '='.repeat((4 - (s.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(b, (c) => c.charCodeAt(0));
  };

  async function kirimJadwal() {
    if (!auth || !db || !auth.currentUser) return;
    if (!('PushManager' in window) || Notification.permission !== 'granted') return;
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ||
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: toBytes(VAPID_PUBLIC_KEY)
        }));
      const json = sub.toJSON();
      const key = json.endpoint.slice(-40).replace(/[^a-zA-Z0-9]/g, '_');
      const items = buildAllScheduledNotifications().map((r) => ({
        id: String(r.id), tag: r.tag, title: r.title, body: r.body, triggerMs: r.triggerMs
      }));
      const ref = db.collection('push').doc(auth.currentUser.uid);
      await ref.set({ subs: { [key]: json } }, { merge: true });
      await ref.set({ items }, { merge: true });
      if (!sudahInfo) {
        sudahInfo = true;
        showToast('Notif HP Tersambung', 'Jadwal sudah terkirim ke server pengingat.', 'success');
      }
    } catch (e) {
      console.error(e);
      showToast('Notif HP Gagal Tersambung', e.message, 'error');
    }
  }

  const jadwalkan = () => {
    clearTimeout(timer);
    timer = setTimeout(kirimJadwal, 3000);
  };

  const asli = window.syncRemindersToSW;
  window.syncRemindersToSW = async () => {
    await asli();
    jadwalkan();
  };

  if (auth) auth.onAuthStateChanged(() => setTimeout(jadwalkan, 3000));
})();
