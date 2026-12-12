const mongoose = require('mongoose');
// Reutiliza la conexión única. Los eventos se observan desde expressApp.
module.exports = () => mongoose.connect(process.env.MONGO_URI);
