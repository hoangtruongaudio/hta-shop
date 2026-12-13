import {defaultFeatureHeading,defaultProductFeatures,featureFigure,renderProductFeatures,resolveProductFeatures} from './ap3-detail.js?v=5';

const MAX_STORIES = 16;
const MAX_PHOTOS = 4;

function element(tag, text = '', cls = '') {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}

function action(text, listener, cls = 'outline-button') {
  const node = element('button',text,cls);
  node.type = 'button';
  node.addEventListener('click',listener);
  return node;
}

function field(label, value, maxLength, {multiline = false, required = false} = {}) {
  const wrapper = element('label',label);
  const input = element(multiline ? 'textarea' : 'input');
  input.value = value;
  input.maxLength = maxLength;
  input.required = required;
  if (multiline) input.rows = 4;
  wrapper.append(input);
  return {wrapper,input};
}

export async function openProductContent(product,{api,imageField,busy}) {
  const endpoint = 'product-content?id='+encodeURIComponent(product.id);
  let {content,revision} = await api(endpoint);
  const original = defaultProductFeatures(product);
  const defaults = () => ({heading:defaultFeatureHeading,intro:original.intro,stories:original.stories.map(({id,label,title,text})=>({id,label,title,text,photos:[]}))});
  const originalStories = new Map(original.stories.map(story=>[story.id,story]));
  let draft = content ? {...content,heading:content.heading || defaultFeatureHeading} : defaults();
  let baseline = JSON.stringify(draft);
  let restore = false, saving = false, previewing = false;

  const dialog = element('dialog','','admin-content-dialog');
  const header = element('header','','admin-content-header');
  const heading = element('h2',product.name+' · Nội dung chi tiết');
  heading.id='admin-content-title';
  dialog.setAttribute('aria-labelledby',heading.id);
  const close = action('Đóng',requestClose);
  header.append(heading,close);

  const form = element('form','','admin-content-form');
  const editor = element('div','','admin-content-editor');
  const info = element('p','Sắp xếp các mục mô tả, thêm ảnh từ máy và xem bố cục trước khi lưu riêng cho mẫu này.');
  const headingField = field('Tiêu đề phần Đặc điểm',draft.heading,150);
  const intro = field('Đoạn mở đầu',draft.intro,350,{multiline:true});
  const rows = element('div','','admin-content-rows');
  const add = action('+ Thêm mục',()=>{
    if (draft.stories.length >= MAX_STORIES) return;
    const story = {id:'custom-'+crypto.randomUUID(),label:'',title:'',text:'',photos:[]};
    draft.stories.push(story);
    changed();
    rows.append(storyEditor(story,true));
    updateAdd();
    rows.lastElementChild.querySelector('input').focus();
  });
  editor.append(info,headingField.wrapper,intro.wrapper,rows,add);

  const preview = element('section','','pd-ap3-detail admin-content-preview');
  preview.hidden=true;
  preview.setAttribute('aria-label','Bản xem trước mô tả sản phẩm');
  const status = element('p','','admin-content-status');
  status.setAttribute('role','status');
  const footer = element('footer','','admin-content-footer');
  const reset = action('Nạp lại nội dung gốc',()=>{
    if (busy() || !confirm('Nạp lại nội dung gốc cho bản đang chỉnh sửa?')) return;
    draft=defaults();
    restore=true;
    headingField.input.value=draft.heading;
    intro.input.value=draft.intro;
    renderRows();
    status.textContent='Đã nạp nội dung gốc. Bấm Lưu nội dung để áp dụng.';
  });
  const toggle = action('Xem trước',()=>{
    if (busy()) { status.textContent='Hãy chờ ảnh tải xong.'; return; }
    if (!previewing && !validate()) return;
    previewing=!previewing;
    if (previewing) {
      renderProductFeatures(preview,product,(src)=>window.open(src,'_blank','noopener'),()=>{},resolveProductFeatures(product,draft));
    } else preview.replaceChildren();
    editor.hidden=reset.hidden=previewing;
    preview.hidden=!previewing;
    toggle.textContent=previewing?'Quay lại chỉnh sửa':'Xem trước';
  });
  const save = element('button','Lưu nội dung','dark-button');
  save.type='submit';
  footer.append(reset,toggle,save);
  form.append(editor,preview,status,footer);
  dialog.append(header,form);

  function changed(){restore=false;status.textContent='Có thay đổi chưa lưu.';}
  function updateAdd(){add.disabled=draft.stories.length>=MAX_STORIES;}
  function renderRows(){rows.replaceChildren(...draft.stories.map(story=>storyEditor(story)));updateAdd();}
  function requestClose(){
    if (saving || busy()) return;
    if ((restore || JSON.stringify(draft)!==baseline) && !confirm('Đóng trình chỉnh sửa và bỏ thay đổi chưa lưu?')) return;
    dialog.close();
  }
  function validate(){
    if (draft.stories.some(story=>!story.title.trim())) {
      status.textContent='Hãy nhập tiêu đề cho tất cả các mục.';
      return false;
    }
    if (draft.stories.some(story=>story.photos.some(photo=>!photo.src || !photo.alt.trim()))) {
      status.textContent='Chọn tệp và nhập mô tả cho từng ảnh, hoặc bỏ ô ảnh trống.';
      return false;
    }
    return true;
  }
  function sortControls(list,item,card){
    const shift=direction=>{
      if (busy()) return;
      const from=list.indexOf(item),to=from+direction;
      if (to<0 || to>=list.length) return;
      const parent=card.parentElement;
      const target=parent.children[to];
      parent.insertBefore(direction<0 ? card : target,direction<0 ? target : card);
      [list[from],list[to]]=[list[to],list[from]];
      changed();
    };
    return [action('Lên',()=>shift(-1)),action('Xuống',()=>shift(1))];
  }
  function photoEditor(story,entry,refreshPhotos){
    const card=element('div','','admin-content-photo');
    const alt=field('Mô tả ảnh (alt)',entry.alt,180,{required:true});
    const fields=imageField('Ảnh minh họa','',entry.src,value=>{entry.src=value;changed();});
    fields.querySelector('button').hidden=true;
    alt.input.addEventListener('input',()=>{entry.alt=alt.input.value;changed();});
    const buttons=element('div','','admin-content-actions');
    buttons.append(...sortControls(story.photos,entry,card),action('Bỏ ảnh',()=>{
      if (busy()) return;
      story.photos.splice(story.photos.indexOf(entry),1);
      card.remove();
      refreshPhotos();
      changed();
    }));
    card.append(fields,alt.wrapper,buttons);
    return card;
  }
  function storyEditor(story,open=false){
    const card=element('details','','admin-content-story');
    card.open=open;
    const summary=element('summary',story.title || 'Mục mới');
    const body=element('div','','admin-content-story-body');
    const top=element('div','','admin-content-actions');
    top.append(...sortControls(draft.stories,story,card),action('Xóa mục',()=>{
      if (busy() || !confirm('Xóa mục này khỏi bản đang chỉnh sửa?')) return;
      draft.stories.splice(draft.stories.indexOf(story),1);
      card.remove();
      updateAdd();
      changed();
    }));
    body.append(top);
    for (const [key,label,max,opts] of [
      ['label','Nhãn tính năng',80,{}],['title','Tiêu đề',150,{required:true}],['text','Nội dung mô tả',1200,{multiline:true}]
    ]) {
      const control=field(label,story[key],max,opts);
      control.input.addEventListener('input',()=>{
        story[key]=control.input.value;
        if(key==='title') summary.textContent=story.title || 'Mục mới';
        changed();
      });
      body.append(control.wrapper);
    }
    const defaultStory=originalStories.get(story.id);
    const defaultFigure=defaultStory && featureFigure(defaultStory,product,src=>window.open(src,'_blank','noopener'));
    const photos=element('div','','admin-content-photos');
    const addPhoto=action('+ Thêm ảnh',()=>{
      if (story.photos.length>=MAX_PHOTOS) return;
      const entry={src:'',alt:''};
      story.photos.push(entry);
      const row=photoEditor(story,entry,refreshPhotos);
      photos.append(row);
      row.querySelector('input[type=file]').focus();
      refreshPhotos();
      changed();
    });
    const defaultCard=element('div','','admin-content-default');
    const visibility=element('label','Ẩn ảnh minh họa gốc khi không dùng ảnh tải lên','admin-content-visibility');
    const check=element('input');
    check.type='checkbox';
    check.checked=story.hideDefaultImage===true;
    visibility.prepend(check);
    check.addEventListener('change',()=>{
      story.hideDefaultImage=check.checked;
      refreshPhotos();
      changed();
    });
    function refreshPhotos(){
      addPhoto.disabled=story.photos.length>=MAX_PHOTOS;
      addPhoto.textContent=defaultFigure && !story.photos.length && !check.checked
        ? 'Thay ảnh minh họa' : '+ Thêm ảnh';
      if (defaultFigure) defaultCard.hidden=story.photos.length>0 || check.checked;
    }
    if (defaultFigure){
      defaultCard.append(element('strong','Ảnh minh họa gốc'),defaultFigure);
      body.append(defaultCard,visibility);
    }
    photos.append(...story.photos.map(entry=>photoEditor(story,entry,refreshPhotos)));
    body.append(photos,addPhoto);
    refreshPhotos();
    card.append(summary,body);
    return card;
  }

  headingField.input.addEventListener('input',()=>{draft.heading=headingField.input.value;changed();});
  intro.input.addEventListener('input',()=>{draft.intro=intro.input.value;changed();});
  dialog.addEventListener('cancel',event=>{event.preventDefault();requestClose();});
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  form.noValidate=true;
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if (saving || busy()) { status.textContent='Hãy chờ ảnh tải xong.';return; }
    if (!validate()) return;
    saving=true;
    save.disabled=close.disabled=toggle.disabled=reset.disabled=true;
    editor.inert=true;
    status.textContent='Đang lưu nội dung…';
    try{
      const result=await api(endpoint,'PUT',{revision,content:restore?null:draft});
      revision=result.revision;
      draft=result.content ? {...result.content,heading:result.content.heading || defaultFeatureHeading} : defaults();
      baseline=JSON.stringify(draft);
      restore=false;
      headingField.input.value=draft.heading;
      intro.input.value=draft.intro;
      renderRows();
      status.textContent='Đã lưu nội dung. Tải lại trang sản phẩm để xem thay đổi.';
    }catch(error){status.textContent=error.message;}
    finally{
      saving=false;
      editor.inert=false;
      save.disabled=close.disabled=toggle.disabled=reset.disabled=false;
    }
  });
  renderRows();
  document.body.append(dialog);
  dialog.showModal();
}
