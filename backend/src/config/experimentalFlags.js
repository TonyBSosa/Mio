// Configuración compartida. El modo TikTok real permanece bloqueado.
const bool = (env, key) => {
  const value = env[key] ?? "false";
  if (!["true", "false"].includes(value))
    throw new Error(`Flag inválido: ${key}`);
  return value === "true";
};
function experimentalFlags(env = process.env) {
  const mode = env.LIVE_CAPTURE_MODE ?? "off";
  const linking = env.BUYER_LINKING_MODE ?? "off";
  if (
    !["off", "simulated", "tiktok"].includes(mode) ||
    !["off", "experimental"].includes(linking)
  )
    throw new Error("Modo experimental inválido");
  if (mode === "tiktok")
    throw new Error(
      "Conector externo bloqueado: vía de acceso permitida pendiente",
    );
  return Object.freeze({
    LIVE_CAPTURE_MODE: mode,
    LIVE_PURCHASE_DETECTION_ENABLED: bool(
      env,
      "LIVE_PURCHASE_DETECTION_ENABLED",
    ),
    BUYER_TIKTOK_LOGIN_ENABLED: bool(env, "BUYER_TIKTOK_LOGIN_ENABLED"),
    BUYER_LINKING_MODE: linking,
    BUYER_CART_ENABLED: bool(env, "BUYER_CART_ENABLED"),
    LIVE_CATALOG_POLICY_ENABLED: bool(env, "LIVE_CATALOG_POLICY_ENABLED"),
  });
}
module.exports = { experimentalFlags };
