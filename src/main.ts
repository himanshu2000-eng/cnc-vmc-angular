import { ChangeDetectionStrategy, Component, inject, provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { bootstrapApplication } from '@angular/platform-browser';
import { CanActivateFn, Router, RouterOutlet, Routes, provideRouter } from '@angular/router';
import { LUCIDE_PROVIDERS } from './app/shared/components/icon/app-icon.map';
import { AdminApi } from './app/admin-api';
import { pages } from './app/catalog';
import { Login } from './app/login';
import { Shell } from './app/shell';
import { Dashboard } from './app/dashboard';
import { Records } from './app/records';

const authorized:CanActivateFn=async route=>{
  const api=inject(AdminApi),router=inject(Router);
  if(!api.token())return router.parseUrl('/login');
  try{if(!Object.keys(api.rights()).length)await api.loadRights();}
  catch{return router.parseUrl('/login');}
  const permission=route.data['page']?.permission;
  return !permission || !!api.rights()['admin_manage_'+permission] || router.parseUrl('/profile');
};
const routes:Routes=[
  ...['login','forgot','reset'].map(mode=>({path:mode==='login'?mode:mode+'-password',component:Login,data:{mode}})),
  {path:'',component:Shell,canActivate:[authorized],children:[
    {path:'',pathMatch:'full',redirectTo:'dashboard'},{path:'dashboard',component:Dashboard},
    {path:'customers',loadChildren:()=>import('./app/modules/customer/customer.module').then(m=>m.CustomerModule)},
    {path:'vendors',loadChildren:()=>import('./app/modules/vendor/vendor.module').then(m=>m.VendorModule)},
    {path:'accounting',loadChildren:()=>import('./app/modules/accounting/accounting.module').then(m=>m.AccountingModule)},
    {path:'admin-reporting',loadChildren:()=>import('./app/modules/admin-reporting/admin-reporting.module').then(m=>m.AdminReportingModule)},
    ...pages.map(page=>({path:page.path,component:Records,data:{page},canActivate:[authorized]})),
  ]},{path:'**',redirectTo:'dashboard'},
];
@Component({changeDetection:ChangeDetectionStrategy.Eager,selector:'app-root',imports:[RouterOutlet],template:'<router-outlet/>'})class App{}
bootstrapApplication(App,{providers:[...LUCIDE_PROVIDERS,provideZoneChangeDetection(),provideRouter(routes),provideHttpClient(withInterceptors([(request,next)=>{
      const api=inject(AdminApi);
      return next(request.url.startsWith('/api/') ? request.clone({setHeaders:{'auth-token':api.token()}}):request);
    }]))]}).catch(console.error);
