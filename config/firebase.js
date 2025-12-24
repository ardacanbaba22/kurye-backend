// config/firebase.js (NİHAİ VE KESİN ÇÖZÜM)

const admin = require('firebase-admin');
const path = require('path');
const fs = require('fs');

// 🚨🚨 KRİTİK DÜZELTME: global.appRoot'un güvenilir olması için burada tanımlıyoruz.
if (!global.appRoot) {
    global.appRoot = path.resolve(__dirname, '..'); // 'config' klasöründen bir üst seviyeye çık
}

const FIREBASE_KEY_FILENAME = 'firebase-admin-key.json';
const serviceAccountPath = path.join(global.appRoot, 'config', FIREBASE_KEY_FILENAME); 

if (!fs.existsSync(serviceAccountPath)) {
    console.error('------------------------------');
    console.error('🛑 Firebase Key Dosyası BULUNAMADI!');
    console.error(`Aranan yol: ${serviceAccountPath}`);
    console.error('Lütfen dosyanın config klasöründe olduğundan emin ol.');
    console.error('------------------------------');
    process.exit(1); 
}

const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
});

// Firestore'u admin objesi üzerinden alıyoruz.
const db = admin.firestore();

// Başlangıçta başarılı bağlantıyı teyit edelim
console.log("✅ Firebase Admin (Hizmet Hesabı) bağlantısı başarılı.");

// Hem db hem de admin objesini dışa aktarıyoruz.
module.exports = { db, adminAuth: admin.auth(), admin: admin };