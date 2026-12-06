const express=require('express');
const {rateLimit}=require('express-rate-limit');
function createBuyerLiveLinkRoutes(service,{origins,remoteBeta=false}){
  const router=express.Router();
  router.use((req,res,next)=>{res.set({'Cache-Control':'no-store','Referrer-Policy':'no-referrer'});
    const originAllowed = !req.headers.origin || origins.includes(req.headers.origin);
    const local = ['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress) && !req.headers['x-forwarded-for'];
    if (!originAllowed || (remoteBeta ? !require('../config/liveObservationConfig').reservationsReady() : !local)) return res.sendStatus(403);
    next();});
  router.use(require('../middlewares/authMiddleware'),require('../middlewares/roleMiddleware')('cliente'));
  router.use(express.json({limit:'2kb'}));
  const handle=fn=>async(req,res)=>{try{res.json(await fn(req));}catch(e){res.status(e.status||503).json({mensaje:e.status?e.message:'No se pudo verificar el vínculo'});}};
  router.get('/:vendedorId',handle(r=>service.state(r.params.vendedorId,r.usuario,r.sesionId)));
  router.post('/:vendedorId/challenge',rateLimit({windowMs:15*60000,limit:10,standardHeaders:'draft-8',legacyHeaders:false}),
    (req,res,next)=>origins.includes(req.headers.origin)?next():res.sendStatus(403),
    handle(r=>service.issue(r.params.vendedorId,r.usuario,r.sesionId,r.body)));
  if (!remoteBeta) router.post('/:vendedorId/review',rateLimit({windowMs:15*60000,limit:10,legacyHeaders:false}),
    (req,res,next)=>origins.includes(req.headers.origin)?next():res.sendStatus(403),
    handle(r=>{if(!r.body||Object.keys(r.body).length)throw Object.assign(new Error('Campos no permitidos'),{status:400});return service.requestReview(r.params.vendedorId,r.usuario,r.sesionId);}));
  return router;
}
module.exports={createBuyerLiveLinkRoutes};
