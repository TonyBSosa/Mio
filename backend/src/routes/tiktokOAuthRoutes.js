const express = require('express');
const { randomBytes } = require('node:crypto');
const { rateLimit } = require('express-rate-limit');
function createOAuthRoutes({ flow, publicOrigin, localOrigin, enabled, profileContext, allowRevoke = true, requireLegalAcceptance = false, authorizeLink = async () => {}, serviceName = 'MIO-DEV Login Kit', trustProxy = 'loopback', registrationRoles = ['cliente'] }) {
  const local=express.Router(), publicApp=express(); publicApp.disable('x-powered-by'); publicApp.set('trust proxy', trustProxy);
  const headers=(_,res,next)=> { res.set({ 'Cache-Control':'no-store', 'Referrer-Policy':'no-referrer', 'X-Content-Type-Options':'nosniff', 'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'" }); next(); };
  const limited=()=>rateLimit({windowMs:60000,limit:20,standardHeaders:'draft-8',legacyHeaders:false,message:{mensaje:'Espera antes de volver a intentar.'}});
  local.use(headers);
  local.get('/status',(_,res)=>res.json({enabled:enabled(),linkingEnabled:enabled(),publicOrigin:enabled()?publicOrigin:null,registrationRoles}));
  local.use(express.json({limit:'4kb'}),limited());
  local.use((req,res,next)=>enabled()?next():res.sendStatus(503));
  local.use((req,res,next)=>req.headers.origin===localOrigin?next():res.sendStatus(403));
  const handle=fn=>async(req,res)=>{try {await fn(req,res);} catch(e) {res.status([400,401,403,409,429,503].includes(e.status)?e.status:503).json({mensaje:'No se pudo completar TikTok Login. Intenta nuevamente.'});}};
  local.post('/begin',handle((req,res)=>{
    let registration;
    const role = req.body?.rol;
    if (role !== undefined && (!['cliente','vendedor'].includes(role) || !registrationRoles.includes(role))) throw Object.assign(new Error(), {status:400});
    if (requireLegalAcceptance) {
      if (req.body?.terminosAceptados !== true) throw Object.assign(new Error(), {status:400});
      const legal = require('../config/legalConfig');
      registration = { legalAcceptance: legal.construirAceptacionLegal({terminosAceptados:true,
        terminosVersion:legal.TERMINOS_VERSION_ACTUAL,privacidadVersion:legal.PRIVACIDAD_VERSION_ACTUAL}) };
    }
    if (role !== undefined) registration = { ...registration, rol: role };
    res.json(flow.begin(req.body?.volver,undefined,registration));
  }));
  local.post('/complete',handle(async(req,res)=>res.json(await flow.complete(req.body))));
  const protect = require('../middlewares/authMiddleware');
  const context = req => ({ usuarioId: String(req.usuario._id), sid: String(req.sesionId),
    cv: require('../services/credentialService').version(req.usuario), rol: req.usuario.rol });
  if (profileContext) {
    local.post('/live-profile/begin',protect,handle(async(req,res)=>{
      if (req.body?.autorizar!==true || Object.keys(req.body).some(k=>k!=='autorizar')) throw Object.assign(new Error(),{status:403});
      res.json(flow.begin('',await profileContext(req)));
    }));
    local.post('/live-profile/complete',protect,handle(async(req,res)=>res.json(await flow.complete(req.body,await profileContext(req)))));
  }
  local.post('/link/begin', protect, handle(async(req,res)=>{
    await authorizeLink(req.usuario);
    if(req.body?.autorizar !== true) throw Object.assign(new Error(),{status:403});
    await require('../services/accountService').reauthenticate(req.usuario,req.body.password);
    if(!await require('../models/sesion').exists({_id:req.sesionId,externalIdentityId:{$exists:false}}))
      throw Object.assign(new Error(),{status:403});
    res.json(flow.begin('',context(req)));
  }));
  local.post('/link/complete', protect, handle(async(req,res)=>{await authorizeLink(req.usuario);res.json(await flow.complete(req.body,context(req)));}));
  // Revocación exclusivamente por el titular autenticado; invalida sesiones externas.
  if (allowRevoke) local.post('/revoke',require('../middlewares/authMiddleware'),handle(async(req,res)=>{
    const identities=await require('../models/identidadExterna').find({usuarioId:req.usuario._id,proveedor:'tiktok',status:'verified'});
    const service=require('../services/externalIdentityService').createIdentityService({enabled});
    for(const identity of identities) await service.revokeIdentity(identity._id,req.usuario._id);
    res.json({revoked:true});
  }));
  publicApp.use(headers);
  publicApp.use((req,res,next)=>req.headers.host===new URL(publicOrigin).host && req.headers['x-forwarded-proto']==='https'?next():res.sendStatus(403));
  publicApp.use(limited());
  publicApp.get('/health',(_,res)=>res.json({service:serviceName,ready:enabled(),liveReal:false}));
  publicApp.get('/auth/tiktok/start',handle((req,res)=>{
    const p=flow.start(req.query.flow);
    res.cookie('__Host-mio_oauth',p.browser,{httpOnly:true,secure:true,sameSite:'lax',path:'/',maxAge:300000});
    res.redirect(p.url);
  }));
  publicApp.get('/auth/tiktok/callback',handle(async(req,res)=>{
    const browser=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('__Host-mio_oauth='))?.slice('__Host-mio_oauth='.length);
    res.clearCookie('__Host-mio_oauth',{httpOnly:true,secure:true,sameSite:'lax',path:'/'});
    const result=await flow.callback(req.query,browser);
    const nonce=randomBytes(18).toString('base64');
    res.set('Content-Security-Policy',"default-src 'none'; script-src 'nonce-"+nonce+"'; frame-ancestors 'none'; base-uri 'none'");
    // Constantes y valores aleatorios; nunca se inserta texto del proveedor.
    res.type('html').send('<!doctype html><html lang="es"><meta charset="utf-8"><title>MIO · TikTok</title><p>Regresa a la ventana de MIO para continuar.</p><script nonce="'+nonce+'">if(window.opener){window.opener.postMessage('+JSON.stringify(result)+','+JSON.stringify(localOrigin)+');window.close();}</script></html>');
  }));
  publicApp.use((_,res)=>res.sendStatus(404));
  return {local,publicApp};
}
module.exports={createOAuthRoutes};
