// server.js
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const app = express();

// 🔥 PORT
const PORT = process.env.PORT || 5000;

// 🔥 Global root path
global.appRoot = path.resolve(__dirname);

// 🔥 Firebase Admin bağlantısı
// NOT: db objesi ve admin'i config dosyasından doğru almalıyız.
const { db } = require("./config/firebase");


// --------------------------------------------------
// 🚨🚨 GLOBAL TANIMLAMA KALDIRILDI 🚨🚨
// Bu kod bloğu silinmiştir:
/*
const { query, where, getDocs, orderBy, limit, doc, updateDoc, addDoc } = require('firebase-admin/firestore');
global.query = query;
global.where = where;
// ... diğer global tanımlamalar
*/
// --------------------------------------------------


// --------------------------------------------------
// Middleware
// --------------------------------------------------
app.use(cors());
app.use(express.json());

// --------------------------------------------------
// Router’lar 
// --------------------------------------------------
const authRoutes = require("./routes/auth");
const courierRoutes = require("./routes/courier");
const adminRoutes = require("./routes/admin");

app.use("/api/auth", authRoutes);
app.use("/api/courier", courierRoutes);
app.use("/api/admin", adminRoutes);

// --------------------------------------------------
// Root
// --------------------------------------------------
app.get("/", (req, res) => {
    res.json({
        status: "OK",
        message: "Kurye Takip Sistemi API Çalışıyor ✔",
        version: "5.0 (Final Code)",
    });
});

// --------------------------------------------------
// Global Error Handler
// --------------------------------------------------
app.use((err, req, res, next) => {
    console.error("----------------------------------------------------");
    console.error("🔥 KRİTİK İŞLEM HATASI YAKALANDI:");
    console.error('İşlem sırasında hata:', err.message);
    console.error(err.stack);
    console.error("----------------------------------------------------");
    res.status(500).json({
        message: "Sunucu hatası",
        detail: err.message,
    });
});

// --------------------------------------------------
// Sunucuyu Başlat
// --------------------------------------------------
app.listen(PORT, () => {
    console.log(`🚀 Server çalışıyor: http://localhost:${PORT}`);
});