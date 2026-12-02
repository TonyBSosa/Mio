// Sin migración obligatoria: rol conserva el valor histórico.
const roles = user => user?.roles?.length ? [...user.roles] : [user?.rol];
const hasRole = (user, role) => roles(user).includes(role);
const roleFilter = role => ({ $and: [{ $or: [{ roles: role }, { roles: { $exists: false }, rol: role }] }] });
module.exports = { roles, hasRole, roleFilter };
