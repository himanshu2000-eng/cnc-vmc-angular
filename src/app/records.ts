import { ChangeDetectorRef, ChangeDetectionStrategy } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Component, ElementRef, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AdminApi, Row } from './admin-api';
import { Field, Page, label } from './catalog';

@Component({changeDetection:ChangeDetectionStrategy.Eager,selector:'app-records',imports:[FormsModule,NgTemplateOutlet],templateUrl:'./records.html'})
export class Records implements OnInit, OnDestroy {
  private cd=inject(ChangeDetectorRef);
  private api=inject(AdminApi);
  readonly page:Page=inject(ActivatedRoute).snapshot.data['page'];
  readonly label=label;
  readonly limit=25;
  readonly transitions=['draft','active','live','expired','cancelled','renew'];
  private readonly abort=new AbortController();
  private listRequest=0;
  @ViewChild('editor') dialog!:ElementRef<HTMLDialogElement>;
  rows:Row[]=[]; fields:Field[]=[]; options:Record<string,Row[]>={};
  draft:Row={}; original:Row={}; chosen:Row|null=null;
  term=''; applied=''; number=1; total=0; loading=true; saving=false; error=''; notice=''; formError='';
  mode:'edit'|'view'|'delete'|'transition'='edit'; transition='active';
  templateCode='subscription_activation';
  templateCodes=['subscription_activation','subscription_payment','subscription_expiry'];
  ngOnInit(){void this.load();}
  ngOnDestroy(){this.abort.abort();}
  async load(){
    const request=++this.listRequest;
    this.loading=true;this.error='';
    try {
      const p=this.page;
      const filter:Row={page:this.number,limit:this.limit};
      if(this.applied && p.search){filter['column']=p.search;filter['search_word']=this.applied;}
      let r;
      if(p.path==='audit') r=await this.call(p.list+'?'+new URLSearchParams({page:String(this.number),limit:String(this.limit),viewer_panel:'admin',search:this.applied}));
      else if(p.path==='templates') r=await this.call(p.list,{code:this.templateCode,template_scope:'admin'});
      else r=await this.call(p.list,p.single?undefined:filter);
      if(request!==this.listRequest)return;
      if(p.single){
        const value=r.data?.record ?? r.data ?? {};
        this.chosen=value;this.mode='edit';
        await this.prepare(value);
      }else{
        this.rows=Array.isArray(r.data)?r.data:[];
        this.total=r.total_records ?? this.rows.length;
      }
    }catch(e){if(request===this.listRequest)this.error=this.message(e);}
    finally{this.cd.markForCheck();if(request===this.listRequest)this.loading=false;}
  }
  call(path:string,body?:Row){return this.api.call(path,body,this.abort.signal);}
  message(e:unknown){return e instanceof Error?e.message:'The request could not be completed.';}
  move(delta:number){this.number+=delta;void this.load();}
  search(){this.applied=this.term.trim();this.number=1;void this.load();}
  display(value:unknown){if(typeof value==='boolean')return value?'Yes':'No';return value===null||value===undefined||value===''?'—':String(value);}
  async prepare(data:Row){
    this.fields=this.chosen && this.page.editFields?this.page.editFields:this.page.fields;
    this.draft={};
    for(const f of this.fields){
      const value=data[f.key];
      this.draft[f.key]=f.type==='file'||f.type==='password'?'':value ?? f.initial ?? (f.type==='checkbox'?false:'');
    }
    this.original={...this.draft};
    this.options={};
    await Promise.all(this.fields.filter(f=>f.lookup).map(async f=>{
      let endpoint=f.lookup!;
      if(f.key==='city_id'){
        if(!data['state_id'])return;
        endpoint += '/'+data['state_id'];
      }
      const result=endpoint.startsWith('POST ')?await this.call(endpoint.slice(5),{}):await this.call(endpoint);
      this.options[f.key]=Array.isArray(result.data)?result.data:[];
    }));
  }
  async changeSelection(field:Field,value:unknown){
    if(field.key!=='state_id'||!this.fields.some(f=>f.key==='city_id'))return;
    this.draft['city_id']='';
    this.options['city_id']=[];
    try{
      if(typeof value==='number'){
        const response=await this.call('get-city-dropdown/'+value);
        if(this.draft['state_id']===value)this.options['city_id']=response.data ?? [];
      }
    }catch(e){this.formError=this.message(e);}finally{this.cd.markForCheck();}
  }
  async open(mode:typeof this.mode,row:Row|null=null){
    this.mode=mode;this.chosen=row;this.formError='';this.notice='';this.saving=true;
    this.fields=[];this.draft={};this.dialog.nativeElement.showModal();
    try{
      let data=row||{};
      if(row && this.page.detail && (mode==='view'||mode==='edit')){
        const path=this.page.detail;
        const result=path.startsWith('POST ')?await this.call(path.slice(5),{res_id:row['id']}):await this.call(path+'/'+row['id']);
        data={...row,...result.data};
      }
      if(mode==='edit')await this.prepare(data);
      if(mode==='view')this.draft=data;
      if(mode==='transition'){this.transition='active';this.draft={new_end_date:''};}
    }catch(e){this.formError=this.message(e);this.fields=[];}
    finally{this.cd.markForCheck();this.saving=false;}
  }
  async file(field:Field,event:Event){
    const input=event.target as HTMLInputElement;
    const file=input.files?.[0];
    if(!file)return;
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>2*1024*1024){
      this.formError='Choose a PNG, JPEG or WebP image up to 2 MB.';input.value='';return;
    }
    this.saving=true;this.formError='';
    try{
      const base64=await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=()=>reject(new Error('Image could not be read.'));r.readAsDataURL(file);});
      this.draft[field.key]={base64_data:base64,filename:file.name,content_type:file.type};
    }catch(e){this.formError=this.message(e);}finally{this.cd.markForCheck();this.saving=false;}
  }
  get detailEntries(){
    return Object.entries(this.draft).filter(([k,v])=>!['id','password','secret_key','token'].includes(k) && v!=null && typeof v!=='object' && v!=='');
  }
  async save(){
    if(this.saving)return;
    const p=this.page;const row=this.chosen;this.saving=true;this.formError='';this.notice='';
    try{
      if(this.mode==='delete' && row)await this.call(p.remove+'/'+row['id']);
      else if(this.mode==='transition' && row){
        const renew=this.transition==='renew';
        await this.call(renew?'renew-subscription':'set-subscription-'+this.transition,
          {res_id:row['id'],...(renew?{new_end_date:this.draft['new_end_date']}:{})});
      }else {
        const payload:Row={};
        for(const f of this.fields){
          const value=this.draft[f.key];
          if(row && value===this.original[f.key])continue;
          if(value===''||value==null){if(row && f.type!=='password' && f.type!=='file')payload[f.key]=null;continue;}
          payload[f.key]=typeof value==='string'?value.trim():value;
        }
        if(row && !p.single)payload[p.idKey||'res_id']=row['id'];
        if(p.path==='templates')Object.assign(payload,this.draft,{code:this.templateCode,template_scope:'admin'});
        // Some update contracts require an unchanged value too.
        if(p.path==='payments' && row)payload['status']=this.draft['status'];
        if(p.path==='subscriptions' && this.draft['start_date']>this.draft['end_date'])throw new Error('End date must be on or after start date.');
        const path=row||p.single?p.update:p.create;
        if(!path)throw new Error('This action is unavailable.');
        await this.call(path,payload);
      }
      if(!p.single)this.dialog.nativeElement.close();
      this.notice=this.mode==='delete'?'Record deleted.':'Changes saved.';
      if(this.mode==='delete' && this.rows.length===1 && this.number>1)this.number--;
      await this.load();
    }catch(e){this.formError=this.message(e);}finally{this.cd.markForCheck();this.saving=false;}
  }
}
