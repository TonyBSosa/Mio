const mongoose=require('mongoose');
const schema=new mongoose.Schema({
  usuarioId:{type:mongoose.Schema.Types.ObjectId,required:true},
  identityId:{type:mongoose.Schema.Types.ObjectId,required:true}, identityRevision:{type:Number,required:true},
  senderId:{type:mongoose.Schema.Types.ObjectId,required:true},senderRevision:{type:Number,required:true},
  hash:{type:String,required:true,select:false},expiresAt:{type:Date,required:true}
},{collection:'desafios_identidad',timestamps:true});
schema.index({expiresAt:1},{expireAfterSeconds:0});
module.exports=mongoose.model('DesafioIdentidad',schema);
