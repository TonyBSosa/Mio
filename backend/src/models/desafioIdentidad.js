const mongoose=require('mongoose');
const schema=new mongoose.Schema({
  usuarioId:{type:mongoose.Schema.Types.ObjectId,required:true},
  identityId:{type:mongoose.Schema.Types.ObjectId,required:true}, identityRevision:{type:Number,required:true},
  senderId:{type:mongoose.Schema.Types.ObjectId,required:function(){return !this.liveId;}},senderRevision:{type:Number,required:function(){return !this.liveId;}},
  vendedorId:{type:mongoose.Schema.Types.ObjectId},liveId:{type:mongoose.Schema.Types.ObjectId},
  roomId:{type:String},sessionId:{type:mongoose.Schema.Types.ObjectId},credentialVersion:{type:String},
  hash:{type:String,required:true,select:false},expiresAt:{type:Date,required:true}
},{collection:'desafios_identidad',timestamps:true});
schema.index({expiresAt:1},{expireAfterSeconds:0});
module.exports=mongoose.model('DesafioIdentidad',schema);
