// middleware/authMiddleware.js
const jwt = require('jsonwebtoken');

// .env dosyasındaki JWT_SECRET'ı kullanır
const JWT_SECRET = process.env.JWT_SECRET || 'cok_gizli_anahtar'; 

const authenticateToken = (req, res, next) => {
    // Header'dan token'ı al
    const authHeader = req.headers['authorization'];
    // Token formatı: 'Bearer TOKEN_STRING'
    const token = authHeader && authHeader.split(' ')[1]; 

    if (token == null) {
        // Token yoksa 401 döndür
        return res.status(401).json({ message: 'Yetkilendirme tokenı gerekli.' });
    }

    // Token'ı doğrula
    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) {
            // Token geçersizse 403 döndür
            return res.status(403).json({ message: 'Token geçersiz veya süresi dolmuş.' });
        }
        
        // Başarılı olursa, kurye bilgilerini request objesine ekle
        req.user = user; 
        next(); 
    });
};

module.exports = authenticateToken;