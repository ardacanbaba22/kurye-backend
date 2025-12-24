// routes/admin.js
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { db, admin } = require('../config/firebase'); 

// Koleksiyon Referansları
const kuryelerRef = db.collection('kuryeler');
const konumRef = db.collection('konum_gecmisi');
const vardiyalarRef = db.collection('vardiyalar'); 
const duyurularRef = db.collection('duyurular'); // 🚨 Yeni Koleksiyon Referansı

// 1. Kurye Ekleme (Merkez koordinat otomasyonu)
router.post('/kurye-ekle', async (req, res) => {
    const { kurye_id, sifre, vardiya_merkez_lat, vardiya_merkez_lon } = req.body;
    
    if (!kurye_id || !sifre || vardiya_merkez_lat === undefined || vardiya_merkez_lon === undefined) {
        return res.status(400).json({ message: 'Kurye ID, şifre ve merkez koordinatları (enlem, boylam) gereklidir.' });
    }

    try {
        const q = kuryelerRef.where("kurye_id", "==", kurye_id).limit(1);
        const snapshot = await q.get();
        
        if (!snapshot.empty) {
            return res.status(409).json({ message: 'Bu Kurye ID zaten kullanımda.' });
        }

        const sifre_hash = await bcrypt.hash(sifre, 10);

        const docRef = await kuryelerRef.add({
            kurye_id: kurye_id,
            sifre_hash: sifre_hash,
            vardiya_merkez_lat: parseFloat(vardiya_merkez_lat),
            vardiya_merkez_lon: parseFloat(vardiya_merkez_lon),
            is_active: false
        });

        res.status(201).json({ message: 'Kurye başarıyla eklendi.', docId: docRef.id });

    } catch (error) {
        console.error('Kurye Ekleme Hatası:', error);
        res.status(500).json({ message: 'Sunucu hatası.' });
    }
});

// 2. Kurye Konum Geçmişi Görüntüleme
router.get('/kurye-konum-gecmisi/:kuryeId', async (req, res) => {
    const { kuryeId } = req.params;

    try {
        const q = konumRef
            .where("kurye_id", "==", kuryeId)
            .orderBy("timestamp", "desc") 
            .limit(1); 
        const snapshot = await q.get();

        const locations = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

        res.json(locations);
    } catch (error) {
        console.error('Konum Geçmişi Hatası:', error);
        res.status(500).json({ message: 'Sunucu hatası.' });
    }
});

// 3. Kuryenin Son Vardiya Durumunu Çekme
router.get('/vardiya-durumu/:kuryeId', async (req, res) => {
    const { kuryeId } = req.params;

    try {
        const q = vardiyalarRef
            .where("kurye_id", "==", kuryeId)
            .orderBy("giris_saati", "desc") 
            .limit(1); 
        const snapshot = await q.get();

        if (snapshot.empty) { return res.json({}); }

        const vardiyaData = snapshot.docs[0].data();
        res.json(vardiyaData);

    } catch (error) {
        console.error('Vardiya Durumu Hatası:', error);
        res.status(500).json({ message: 'Sunucu hatası.' });
    }
});

// 4. Admin Tarafından Manuel Konum Kaydı
router.post('/manuel-konum-gonder', async (req, res) => {
    const { kurye_id, enlem, boylam } = req.body;

    if (!kurye_id || enlem === undefined || boylam === undefined) {
        return res.status(400).json({ message: 'Kurye ID, Enlem ve Boylam bilgileri gerekli.' });
    }

    try {
        const qKurye = kuryelerRef.where("kurye_id", "==", kurye_id).limit(1);
        const kuryeSnapshot = await qKurye.get();

        if (kuryeSnapshot.empty) { return res.status(404).json({ message: 'Belirtilen Kurye ID sistemde bulunamadı.' }); }

        await konumRef.add({
            kurye_id: kurye_id,
            enlem: parseFloat(enlem),
            boylam: parseFloat(boylam),
            timestamp: admin.firestore.FieldValue.serverTimestamp()
        });

        res.status(200).json({ message: `${kurye_id} kuryesi için konum başarıyla manuel kaydedildi.` });

    } catch (error) {
        console.error('Manuel Konum Kaydetme Hatası:', error);
        res.status(500).json({ message: 'Sunucu hatası.' });
    }
});

// 5. TÜM KURYELERİ VE SON VARDİYA DURUMUNU LİSTELEME
router.get('/tum-kuryeler-ve-vardiya', async (req, res) => {
    try {
        const kuryeSnapshot = await kuryelerRef.get();
        const tumKuryeler = [];
        const vardiyaSorgulari = [];

        kuryeSnapshot.docs.forEach(doc => {
            const kuryeData = doc.data();
            tumKuryeler.push(kuryeData);
            
            const q = vardiyalarRef
                .where("kurye_id", "==", kuryeData.kurye_id)
                .orderBy("giris_saati", "desc") 
                .limit(1);
                
            vardiyaSorgulari.push(q.get());
        });

        const vardiyaSonuclari = await Promise.all(vardiyaSorgulari);
        
        const nihaiListe = tumKuryeler.map((kurye, index) => {
            const vardiyaDoc = vardiyaSonuclari[index].docs[0];
            let vardiyaBilgisi = {};

            if (vardiyaDoc) {
                vardiyaBilgisi = {
                    giris_saati: vardiyaDoc.data().giris_saati,
                    cikis_saati: vardiyaDoc.data().cikis_saati,
                    aktif: vardiyaDoc.data().cikis_saati === null
                };
            }

            return { kurye_id: kurye.kurye_id, ...vardiyaBilgisi };
        });

        res.json(nihaiListe);

    } catch (error) {
        console.error('Tüm Kurye Listesi Hatası:', error);
        res.status(500).json({ message: 'Sunucu hatası.' });
    }
});

// 6. YENİ: VARDİYA/DUYURU LİSTESİ EKLEME (Admin'den)
router.post('/duyuru-ekle', async (req, res) => {
    const { baslik, icerik, kurye_listesi } = req.body; 
    
    if (!baslik || !icerik || !kurye_listesi || kurye_listesi.length === 0) {
        return res.status(400).json({ message: 'Başlık, içerik ve kurye listesi (ID) gereklidir.' });
    }

    try {
        await duyurularRef.add({
            baslik: baslik,
            icerik: icerik,
            kurye_listesi: kurye_listesi,
            olusturma_tarihi: admin.firestore.FieldValue.serverTimestamp()
        });

        res.status(201).json({ message: 'Yeni vardiya/duyuru listesi başarıyla yayınlandı.' });

    } catch (error) {
        console.error('Duyuru Ekleme Hatası:', error);
        res.status(500).json({ message: 'Sunucu hatası.' });
    }
});


module.exports = router;