const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const config = require('./config.cjs');
const { ObjectId } = require('../../backend/node_modules/mongoose').Types;
const bcrypt = require('../../backend/node_modules/bcryptjs');
const id = '507f1f77bcf86cd799439901';
const email = 'admin@mio-dev.invalid';

async function prepare() {
  // load y databaseConnection verifican worktree, perfil, URI, replica, dbpath
  // y marca de instalación. Nunca se admite una URI ni cuenta por argumentos.
  const profile = config.load();
  const connection = await config.databaseConnection();
  try {
    const users = connection.db.collection('usuarios');
    const current = await users.findOne({ _id: new ObjectId(id) });
    const file = path.join(config.local, 'admin-access.json');
    let access;
    if (fs.existsSync(file)) {
      access = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (access.instanceId !== profile.instanceId || access.id !== id || access.email !== email ||
          typeof access.password !== 'string' || !/^DEV-ADMIN-[A-Za-z0-9_-]{27}$/.test(access.password))
        throw new Error('Acceso privado administrativo inconsistente; no se sobrescribe');
    } else {
      if (current) throw new Error('La cuenta ya existe sin acceso privado; no se reasigna ni cambia su contraseña');
      access = { instanceId: profile.instanceId, id, email, password: 'DEV-ADMIN-' + crypto.randomBytes(20).toString('base64url') };
      fs.writeFileSync(file, JSON.stringify(access, null, 2), { flag: 'wx', mode: 0o600 });
    }
    if (current) {
      if (current.email !== email || current.rol !== 'admin' ||
          (current.roles && (current.roles.length !== 1 || current.roles[0] !== 'admin')) ||
          current.estado !== 'activo' || current.deletedAt || current.adminRestriction?.tipo ||
          !await bcrypt.compare(access.password, current.password))
        throw new Error('Cuenta administrativa existente distinta; no se modifica');
      return { created: false };
    }
    if (await users.findOne({ email })) throw new Error('Correo fixture ya ocupado; no se reasigna');
    await users.insertOne({ _id: new ObjectId(id), nombre: 'Administrador ficticio DEV', email,
      password: await bcrypt.hash(access.password, 12), rol: 'admin', roles: ['admin'], estado: 'activo',
      credentialVersion: crypto.randomUUID(), emailVerifiedAt: new Date(), emailVerificationRequired: false,
      deletedAt: null, createdAt: new Date(), updatedAt: new Date() });
    return { created: true };
  } finally { await connection.close(); }
}
if (require.main === module) {
  if (process.argv.length !== 2) {
    console.error('Este comando DEV no acepta argumentos'); process.exitCode = 1;
  } else prepare().then(() => console.log('Administrador ficticio listo. Consulta .local/admin-access.json en tu editor; no compartas sus claves.'))
    .catch(() => { console.error('No se preparó el administrador DEV. Revisa la instancia y su acceso privado; no se modifican cuentas existentes.'); process.exitCode = 1; });
}
module.exports = { prepare };
