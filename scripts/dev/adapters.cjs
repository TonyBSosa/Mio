const { randomBytes } = require("node:crypto");
function install(config) {
  if (
    config.MIO_DEV_PROFILE !== "MIO-DEV-7.0" ||
    config.SMTP_MODE !== "simulated" ||
    config.STORAGE_MODE !== "simulated"
  )
    throw new Error("Adaptadores exclusivos DEV");
  const messages = [],
    objects = new Map(),
    grants = new Map();
  const send = async (...args) => {
    if (messages.length >= 100) messages.shift();
    messages.push({ at: Date.now(), args });
    return { simulated: true };
  };
  const mail = require.resolve("../../backend/src/services/correoService");
  require.cache[mail] = {
    id: mail,
    filename: mail,
    loaded: true,
    exports: {
      enviarRecuperacion: send,
      enviarVerificacion: send,
      verificarSMTP: async () => ({ simulated: true }),
      enviarIntento: send,
      reintentable: () => false,
    },
  };
  const storage =
    require.resolve("../../backend/src/services/comprobanteStorage");
  require.cache[storage] = {
    id: storage,
    filename: storage,
    loaded: true,
    exports: {
      configurado: () => true,
      subir: async (key, bytes) => {
        if (objects.size >= 100 || bytes.length > 5242880)
          throw new Error("Límite Storage simulado");
        objects.set(key, Buffer.from(bytes));
      },
      eliminar: async (key) => {
        objects.delete(key);
      },
      firmar: async (key) => {
        if (!objects.has(key))
          throw new Error("Imagen simulada no disponible tras reinicio");
        for (const [k, v] of grants)
          if (v.until <= Date.now()) grants.delete(k);
        if (grants.size >= 1000) throw new Error("Límite de accesos simulados");
        const token = randomBytes(32).toString("hex");
        grants.set(token, { key, until: Date.now() + 60000 });
        return {
          url: `http://127.0.0.1:3007/__dev/image/${token}`,
          duraSegundos: 60,
        };
      },
    },
  };
  return {
    image(req, res) {
      const g = grants.get(req.params.token);
      if (!g || g.until <= Date.now() || !objects.has(g.key))
        return res.sendStatus(404);
      res
        .set({
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        })
        .type("image/webp")
        .send(objects.get(g.key));
    },
    clear() {
      messages.length = 0;
      objects.clear();
      grants.clear();
    },
    counts: () => ({
      simulatedMail: messages.length,
      simulatedObjects: objects.size,
    }),
  };
}
module.exports = { install };
