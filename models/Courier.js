// models/Courier.js
const mongoose = require('mongoose');
const { Schema } = mongoose;

const CourierSchema = new Schema({
    kurye_id: { type: String, required: true, unique: true },
    sifre_hash: { type: String, required: true },
    vardiya_merkez_lat: { type: Number },
    vardiya_merkez_lon: { type: Number },
}, { timestamps: true }); // Kayıt zamanını otomatik ekler

const Courier = mongoose.model('Courier', CourierSchema);
module.exports = Courier;