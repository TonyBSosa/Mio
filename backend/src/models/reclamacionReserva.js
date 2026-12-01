const mongoose=require('mongoose');
// Candidato de recuperación: nunca constituye autorización sobre una reserva.
const schema=new mongoose.Schema({
 identityId:{type:mongoose.Schema.Types.ObjectId,required:true,immutable:true},
 usuarioId:{type:mongoose.Schema.Types.ObjectId,required:true,immutable:true},
 reservaId:{type:mongoose.Schema.Types.ObjectId,required:true,immutable:true},
 emisorId:{type:mongoose.Schema.Types.ObjectId,required:true,immutable:true},
 vendedorId:{type:mongoose.Schema.Types.ObjectId,required:true,immutable:true},
 liveId:{type:mongoose.Schema.Types.ObjectId,required:true,immutable:true},
 usernameAutenticado:{type:String,required:true},
 method:{type:String,default:'oauth_username_recent'},confidence:{type:String,default:'provisional'},
 locatedAt:{type:Date,required:true},estado:{type:String,enum:['provisional','revision','resuelta','rechazada'],default:'provisional'},
 reviewEvidence:{type:String,maxlength:500,select:false}, revisadaEn:Date
},{collection:'reclamaciones_reserva',timestamps:true});
schema.index({identityId:1,reservaId:1},{unique:true});
schema.index({vendedorId:1,estado:1});
module.exports=mongoose.model('ReclamacionReserva',schema);
