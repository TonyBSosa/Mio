const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    // Ausente = cuenta local histórica. No cambia su identidad ni su verificación.
    authenticationMode: { type: String, enum: ['local', 'external'], immutable: true,
      validate: { validator: function (mode) {
        return mode !== 'external' || (['cliente','vendedor'].includes(this.rol) && !this.password &&
          (!this.roles?.length || this.roles.every(role => role === this.rol)));
      }, message: 'Cuenta externa sin contraseña local ni rol administrativo' } },
    // Sin default en Required: documentos históricos NO se marcan verificados ni nuevos.
    emailVerifiedAt: { type: Date, default: null },
    emailVerificationRequired: Boolean,
    emailVerification: { hash: String, email: String, credentialVersion: String, expiresAt: Date },
    verificationRequest: { slot: String, windowStartedAt: Date, count: Number, nextAllowedAt: Date },
    registrationPendingUntil: Date,
    adminRestriction: { tipo: { type: String, enum: ['bloqueado', 'suspendido', 'baneado'] }, hasta: Date, perfilActivo: Boolean },
    credentialVersion: { type: String },
    deletedAt: { type: Date, default: null },
    recoveryRequest: {
      slot: String, windowStartedAt: Date, count: Number, nextAllowedAt: Date,
    },
    // Sin default: cuentas existentes no se alteran y futuras versiones pueden auditarse.
    legalAcceptance: {
      type: new mongoose.Schema(
        {
          acceptedAt: Date,
          termsVersion: { type: String, trim: true, maxlength: 48 },
          privacyVersion: { type: String, trim: true, maxlength: 48 },
        },
        { _id: false }
      ),
      default: undefined,
    },
    nombre: {
      type: String,
      required: true,
      trim: true
    },

    telefono: { type: String, trim: true, maxlength: 40 },
    tiktokProfile: { displayName: { type: String, maxlength: 200 }, avatarUrl: { type: String, maxlength: 2048 }, observedAt: Date },

    email: {
      type: String,
      required: function () { return this.authenticationMode !== 'external'; },
      lowercase: true,
      trim: true
    },

    password: {
      type: String,
      required: function () { return this.authenticationMode !== 'external'; },
      select: false
    },

    roles: { type: [{ type: String, enum: ['cliente', 'vendedor', 'admin'] }], default: undefined },
    accountGuard: { type: Number, select: false },
    rol: {
      type: String,
      enum: ["vendedor", "admin", "cliente"],
      default: "vendedor"
    },

    estado: {
      type: String,
      enum: ["activo", "inactivo"],
      default: "activo"
    }
  },
  {
    timestamps: true,
    collection: "usuarios"
  }
);

userSchema.index({ 'adminRestriction.tipo': 1, 'adminRestriction.hasta': 1 });
// Los documentos externos omiten email; null y cadenas vacías no son correos.
userSchema.index({ email: 1 }, { unique: true, name: 'email_present_unique',
  partialFilterExpression: { email: { $type: 'string' } } });

userSchema.set("toJSON", {
  transform: (document, returnedObject) => {
    delete returnedObject.adminRestriction;
    delete returnedObject.accountGuard;
    delete returnedObject.password;
    delete returnedObject.credentialVersion;
    delete returnedObject.recoveryRequest;
    delete returnedObject.emailVerification;
    delete returnedObject.verificationRequest;
    delete returnedObject.registrationPendingUntil;
    return returnedObject;
  }
});

const User = mongoose.model("User", userSchema);

module.exports = User;
