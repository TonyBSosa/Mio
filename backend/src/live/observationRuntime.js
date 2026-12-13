const settings = require('../config/liveObservationConfig');
function install(server, app) {
  if (!settings.configuration()) return null;
  const service = require('./cabinaService').createCabinaService({observationOnly:true,
    externalAccess:settings.access,resolveIdentity:require('./observationIdentity').resolve});
  require('./lifecycle').install(service);
  const buyerLink = require('../services/buyerLiveLinkService').createBuyerLiveLinkService({context:service.linkingContext,enabled:settings.reservationsReady});
  app.use('/api/buyer-live-link',require('../routes/buyerLiveLinkRoutes').createBuyerLiveLinkRoutes(buyerLink,{origins:[require('../config/renderBetaConfig').WEB],remoteBeta:true}));
  const transport = require('./transport').installCabina(server,app,service,
    {origins:[require('../config/renderBetaConfig').WEB],observationOnly:true});
  return transport;
}
module.exports = { install };
