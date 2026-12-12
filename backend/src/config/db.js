const mongoose = require('mongoose');
// Propagar el rechazo al arranque: conserva verificación beta y diagnóstico seguro.
// Nunca crear índices/colecciones implícitamente en el perfil beta.
module.exports = (options = {}) => mongoose.connect(process.env.MONGO_URI, options);
