// routes/auth.js
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// 🔥 db ve admin objesi config/firebase.js'ten geliyor.
const { db, admin } = require('../config/firebase'); 
// DİKKAT: Sorgu fonksiyonları (query, where, getDocs) require edilmemiştir.

const JWT_SECRET = process.env.JWT_SECRET || 'cok_gizli_anahtar'; 
const kuryelerRef = db.collection('kuryeler'); 

router.post('/login', async (req, res) => {
    const { kurye_id, sifre } = req.body;

    try {
        // 🚨 METOT ZİNCİRLEME KULLANIMI: En stabil Firestore sorgu yöntemi.
        const snapshot = await kuryelerRef
            .where("kurye_id", "==", kurye_id)
            .limit(1) 
            .get();

        if (snapshot.empty) {
            return res.status(401).json({ message: 'Kurye ID veya şifre yanlış.' });
        }

        const kuryeDoc = snapshot.docs[0];
        const kuryeData = kuryeDoc.data();

        // Şifre Kontrolü
        const sifreDogru = await bcrypt.compare(sifre, kuryeData.sifre_hash);

        if (!sifreDogru) {
            return res.status(401).json({ message: 'Kurye ID veya şifre yanlış.' });
        }

        // Başarılı giriş: JWT oluşturma
        const token = jwt.sign(
            { id: kuryeDoc.id, kuryeId: kuryeData.kurye_id },
            JWT_SECRET,
            { expiresIn: '8h' } 
        );

        res.json({ token, kuryeId: kuryeData.kurye_id });

    } catch (error) {
        console.error('Giriş Hatası:', error);
        res.status(500).json({ message: 'Sunucu hatası.' });
    }
});

module.exports = router;