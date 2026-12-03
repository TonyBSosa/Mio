// Independiente de las restricciones experimentales. Ausente/inválido = apagado.
const roleSwitchingEnabled = (env = process.env) => env.ACCOUNT_ROLE_SWITCHING_ENABLED === 'true';
module.exports = { roleSwitchingEnabled };
