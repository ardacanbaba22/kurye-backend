// routes/courier.js
const express = require('express');
const router = express.Router();
const { db, admin } = require('../config/firebase');

const { haversineMesafe } = require('../utils/geo'); 
const authenticateToken = require('../middleware/authMiddleware'); 

// Koleksiyon Referansları
const kuryelerRef = db.collection('kuryeler');
const konumRef = db.collection('konum_gecmisi');
const vardiyalarRef = db.collection('vardiyalar');
const duyurularRef = db.collection('duyurular'); // 🚨 Yeni Koleksiyon Referansı

const MAX_MESAFE = 300; 

// 1. Vardiya Giriş (Plan kontrolü kaldırıldı, orijinal mesafe kontrolü kaldı)
router.post('/vardiya-giris', authenticateToken, async (req, res) => {
    const kuryeAppId = req.user.kuryeId; 
    const { lat, lon } = req.body; 

    try {
        // ... Mesafe kontrolü ve aktif vardiya kontrolü (Orijinal Mantık) ...
        const kuryeSnapshot = await kuryelerRef.where("kurye_id", "==", kuryeAppId).limit(1).get();
        if (kuryeSnapshot.empty) return res.status(404).json({ message: 'Kurye bilgileri bulunamadı.' });
        const kuryeData = kuryeSnapshot.docs[0].data();
        const { vardiya_merkez_lat, vardiya_merkez_lon } = kuryeData;
        const mesafe = haversineMesafe(lat, lon, vardiya_merkez_lat, vardiya_merkez_lon);

        if (mesafe > MAX_MESAFE) {
            return res.status(403).json({ 
                message: `Giriş yapamazsınız. Merkeze ${mesafe.toFixed(2)} metre uzaktasınız.`,
                mesafe: mesafe.toFixed(2)
            });
        }
        
        const qShift = vardiyalarRef
            .where("kurye_id", "==", kuryeAppId)
            .where("cikis_saati", "==", null)
            .limit(1);
        const shiftSnapshot = await qShift.get();

        if (!shiftSnapshot.empty) {
             return res.status(400).json({ message: 'Zaten açık bir vardiyanız bulunmaktadır.' });
        }
        
        // Yeni Vardiya Kaydını oluştur
        await vardiyalarRef.add({
            kurye_id: kuryeAppId,
            giris_saati: admin.firestore.FieldValue.serverTimestamp(),
            giris_lat: lat,
            giris_lon: lon,
            cikis_saati: null 
        });
        
        res.json({ message: 'Vardiya girişi başarılı.', mesafe: mesafe.toFixed(2) });

    } catch (error) {
        console.error('Vardiya Giriş Hatası:', error);
        res.status(500).json({ message: 'Sunucu hatası.' });
    }
});

// 2. Vardiya Çıkış
router.post('/vardiya-cikis', authenticateToken, async (req, res) => {
    // ... (Kod aynı kalır) ...
    const kuryeAppId = req.user.kuryeId;
    const { lat, lon } = req.body; 

    try {
        const qKurye = kuryelerRef.where("kurye_id", "==", kuryeAppId).limit(1).get();
        const kuryeSnapshot = await qKurye;
        const kuryeData = kuryeSnapshot.docs[0].data();

        const { vardiya_merkez_lat, vardiya_merkez_lon } = kuryeData;

        // --- MESAFA KONTROLÜ ---
        const mesafe = haversineMesafe(lat, lon, vardiya_merkez_lat, vardiya_merkez_lon);

        if (mesafe > MAX_MESAFE) {
            return res.status(403).json({ 
                message: `Çıkış yapamazsınız. Merkeze ${mesafe.toFixed(2)} metre uzaktasınız.`,
                mesafe: mesafe.toFixed(2)
            });
        }

        // --- AÇIK VARDİYAYI BUL ---
        const qShift = vardiyalarRef
            .where("kurye_id", "==", kuryeAppId)
            .where("cikis_saati", "==", null)
            .limit(1);

        const shiftSnapshot = await qShift.get();

        if (shiftSnapshot.empty) {
            return res.status(400).json({ message: 'Kapatılacak açık bir vardiyanız bulunmamaktadır.' });
        }

        const shiftDocRef = shiftSnapshot.docs[0].ref;
        
        await shiftDocRef.update({
            cikis_saati: admin.firestore.FieldValue.serverTimestamp(),
            cikis_lat: lat,
            cikis_lon: lon,
        });
        
        res.json({ message: 'Vardiya çıkışı başarılı.', mesafe: mesafe.toFixed(2) });

    } catch (error) {
        console.error('Vardiya Çıkış Hatası:', error);
        res.status(500).json({ message: 'Sunucu hatası.' });
    }
});

// 3. Konum Güncelleme Endpoint'i
router.post('/konum-gonder', authenticateToken, async (req, res) => {
    // ... (Kod aynı kalır) ...
    const kuryeAppId = req.user.kuryeId;
    const { lat, lon } = req.body; 

    if (!lat || !lon) {
        return res.status(400).json({ message: 'Enlem ve Boylam bilgisi gerekli.' });
    }

    try {
        await konumRef.add({
            kurye_id: kuryeAppId,
            enlem: lat,
            boylam: lon,
            timestamp: admin.firestore.FieldValue.serverTimestamp()
        });

        res.status(200).json({ message: 'Konum başarıyla kaydedildi.' });

    } catch (error) {
        console.error('Konum Kaydetme Hatası:', error);
        res.status(500).json({ message: 'Sunucu hatası.' });
    }
});

// 4. YENİ: AKTİF DUYURU LİSTESİNİ ÇEKME (Vardiyadan Bağımsız)
router.get('/duyuru-cek', async (req, res) => {
    try {
        const q = duyurularRef
            .orderBy("olusturma_tarihi", "desc")
            .limit(1);
            
        const snapshot = await q.get();

        if (snapshot.empty) {
            return res.json({ message: 'Henüz yayınlanmış bir duyuru/plan bulunmamaktadır.', duyuru: null });
        }
        
        const duyuruData = snapshot.docs[0].data();

        res.json({
            message: 'Duyuru başarıyla çekildi.',
            duyuru: {
                baslik: duyuruData.baslik,
                icerik: duyuruData.icerik,
                kurye_listesi: duyuruData.kurye_listesi,
                tarih: duyuruData.olusturma_tarihi
            }
        });

    } catch (error) {
        console.error('Duyuru Çekme Hatası:', error);
        res.status(500).json({ message: 'Sunucu hatası.' });
    }
});

module.exports = router;