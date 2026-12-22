export interface Field { key: string; label: string; type: string; required?: boolean; choices?: string[]; lookup?: string; initial?: string | number | boolean; }
export interface Page {
  path: string; title: string; singular: string; group: string; permission?: string;
  list: string; create?: string; update?: string; remove?: string; detail?: string;
  idKey?: string; columns: string[]; fields: Field[]; editFields?: Field[];
  single?: boolean; search?: string; filter?: string; readOnly?: boolean;
}
export const label = (key: string) => key.replace(/^admin_manage_/, 'Manage ').replace(/^reporting_/, '').replace(/_/g,' ').replace(/^./, c=>c.toUpperCase());
const f = (key:string, type='text', required=false, title=label(key)):Field => ({key,label:title,type,required});
const ref = (key:string,lookup:string,required=false,title=label(key.replace(/_id$/,''))):Field => ({...f(key,'select',required,title),lookup});
const choice = (key:string,choices:string[],initial=choices[0]):Field => ({...f(key,'select',true),choices,initial});
const flag = (key:string, initial=false):Field => ({...f(key,'checkbox'),initial});
const name = f('name','text',true);
const city = ref('city_id','get-city-dropdown'), state = ref('state_id','get-state-dropdown'), country=ref('country_id','get-country-dropdown');
const address=[f('street'),country,state,city,f('pincode')];
const contact=[name,f('email','email',true),f('mobile_number','tel'),f('street'),state,city];
const owner=ref('mobile_user_id','POST get-dealer-list',false,'Owner');
const industry=ref('industry_id','POST get-industry-dropdown-list',true,'Industry');
const subscription=ref('subscription_id','get-subscription-dropdown-list',true,'Subscription');
const permissions=['users','roles','master_data','subscription','settings'].map(key=>flag('admin_manage_'+key));
const paymentStatus=choice('status',['completed','pending','failed','refunded']);
const billing='Subscriptions', records='Directory', masters='Master data', system='Administration';
export const brandingFields=[f('reporting_company_name'),f('reporting_email','email'),f('reporting_phone','tel'),f('reporting_street'),f('reporting_pincode'),f('reporting_gst_number'),f('reporting_vat_number'),f('reporting_cin_number'),f('reporting_theme_color','color'),f('reporting_label_color','color'),f('reporting_value_color','color'),f('reporting_table_header_color','color'),f('reporting_logo','file'),f('reporting_watermark_logo','file')];
function crud(path:string,title:string,singular:string,group:string,permission:string,api:string,fields:Field[],columns:string[]):Page {
  return {path,title,singular,group,permission,list:'get-'+api+'-list',create:'create-'+api,update:'update-'+api,remove:'delete-'+api,fields,columns,search:'name'};
}
const industryFields=[name,choice('industry_type',['manufacturing','service','hybrid']),f('email','email'),f('phone','tel'),f('website','url'),...address,f('gst_number'),f('vat_number'),f('cin_number'),flag('is_active',true),f('document','file',false,'Company logo'),flag('override_reporting'),...brandingFields];
const subFields=[f('name'),industry,owner,f('start_date','date',true),f('end_date','date',true),flag('auto_renew'),flag('tax_included',true)];
const payFields=[subscription,ref('payment_type_id','get-admin-payment-type-dropdown'),f('amount','decimal',true),{...f('currency'),initial:'INR'},f('transaction_reference'),f('payment_date','date'),paymentStatus,f('notes','textarea')];
export const pages: Page[]=[
  {...crud('industries','Industries','industry',records,'master_data','industry',[...industryFields,{...owner,key:'user_id'}],['name','industry_type','email','city_name','is_active']),detail:'get-industry-form',editFields:industryFields},
  {...crud('owners','Industry owners','owner',records,'users','customer',contact,['name','email','mobile_number','industry_name']),detail:'get-mobile-user-form',update:'update-user',remove:undefined,idKey:'id'},
  {...crud('access','Industry access','assignment',records,'users','mobile-users-industry-rel',[industry,{...owner,required:true},ref('user_role_id','get-user-role-dropdown')],['industry_name','mobile_user_name','user_role_name']),update:undefined,search:undefined},
  {...crud('subscriptions','Subscriptions','subscription',billing,'subscription','subscription',subFields,['name','industry_name','status_name','end_date','total_amount']),detail:'get-subscription-form'},
  {...crud('plans','Subscription plans','plan',billing,'subscription','system-product',[name,f('price','decimal',true),choice('billing_cycle',['monthly','quarterly','yearly','one_time']),f('max_users','number'),f('description','textarea'),flag('is_active',true)],['name','billing_cycle','price','max_users','is_active']),detail:'POST get-system-product-form'},
  {...crud('lines','Subscription items','item',billing,'subscription','subscription-line',[{...subscription,key:'subscriptions_id'},ref('product_id','get-service-product-dropdown-list',true,'Plan'),{...f('quantity','decimal',true),initial:1},f('price','decimal',true),f('tax_amount','decimal')],['product_name','subscriptions_id','quantity','price','subtotal']),search:undefined,detail:'get-subscription-line-form'},
  {...crud('payments','Payments','payment',billing,'subscription','subscription-payment',payFields,['subscription_name','industry_name','amount','currency','status']),create:'record-subscription-payment',update:'update-subscription-payment-status',remove:undefined,editFields:[paymentStatus,f('notes','textarea')],detail:'get-subscription-payment-form',search:undefined},
  ...(['country','state','city'] as const).map((kind,i)=>crud(['countries','states','cities'][i],['Countries','States','Cities'][i],kind,masters,'master_data','industry-'+kind+'-master',[name,...[[],[country],[state]][i]],['name',...[[],['country_name'],['state_name']][i]])),
  crud('payment-types','Payment methods','payment method',masters,'master_data','admin-payment-type',[name,ref('type_id','get-payment-type-master-dropdown',true,'Method type')],['name','type_name']),
  {...crud('users','Admin users','user',system,'users','user',[...contact,ref('user_role_id','get-user-role-dropdown-list',true,'Role'),flag('is_active',true)],['name','email','user_role_name','is_active']),idKey:'id',detail:'get-mobile-user-form'},
  {...crud('roles','Roles','role',system,'roles','user-role',[name,...permissions],['name',...permissions.map(p=>p.key)]),idKey:'id'},
  {path:'settings',title:'General settings',singular:'settings',group:system,permission:'settings',single:true,list:'get-general-settings',update:'update-settings-form',fields:[name,f('tagline'),f('email','email'),f('logo_url','url')],columns:[]},
  {path:'reporting',title:'Document branding',singular:'branding',group:system,permission:'settings',single:true,list:'get-admin-reporting',update:'save-admin-reporting',fields:brandingFields,columns:[]},
  {path:'mail',title:'Mail server',singular:'mail server',group:system,permission:'settings',single:true,list:'get-mail-server-settings',update:'update-settings-form',fields:[f('server'),f('port','number'),f('username'),f('password','password'),f('default_sender','email'),flag('use_tls'),flag('use_ssl')],columns:[]},
  {path:'templates',title:'Email templates',singular:'template',group:system,permission:'settings',single:true,list:'get-admin-email-template',update:'save-admin-email-template',fields:[name,f('subject','text',true),f('body_html','textarea',true),flag('is_active',true)],columns:[]},
  {path:'audit',title:'Audit history',singular:'event',group:system,list:'audit-logs/list',readOnly:true,fields:[],columns:['created_at','entity_type','action','summary']},
  {path:'profile',title:'My profile',singular:'profile',group:'Account',single:true,list:'get-my-profile',update:'update-my-profile',fields:[name,f('mobile_number','tel'),...address.filter(x=>x.key!=='pincode'),f('document','file',false,'Profile photo')],columns:[]},
];
