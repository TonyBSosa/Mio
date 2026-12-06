const mongoose = require("mongoose");

const connectDatabase = async (options = {}) => {
  try {

    await mongoose.connect(process.env.MONGO_URI, options);

    console.log("MongoDB conectado correctamente");

  } catch (error) {

    console.log("Error conectando MongoDB");

    process.exit(1);
  }
};

module.exports = connectDatabase;
