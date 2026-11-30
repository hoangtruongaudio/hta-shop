export function makeCustomProduct(input,existing){
 const id=String(input.id||'').trim();
 if(!/^[a-z0-9][a-z0-9-]{2,49}$/.test(id)||existing.some(p=>p.id===id))throw new Error('Mã sản phẩm dùng 3–50 chữ thường, số, dấu gạch ngang và không được trùng.');
 if(typeof input.realPhoto!=='string'||!input.realPhoto)throw new Error('Chọn ảnh sản phẩm trước khi lưu.');
 return {id,custom:true,name:input.name,price:input.price,originalPrice:input.originalPrice??null,category:'SẢN PHẨM CỦA SHOP',kicker:'KHÁM PHÁ SẢN PHẨM',shortName:input.name,edition:'',tagline:input.tagline,description:input.description,tags:[],storyTitle:input.name,storyDescription:input.description,features:[],specs:[['Thông tin sản phẩm',input.description]],motion:{type:'static'},media:{product:input.realPhoto,lifestyle:input.realPhoto,gallery:[{src:input.realPhoto,alt:input.name}]},details:{headline:[input.name],faqs:[]}};
}
