import { ChangeDetectionStrategy } from '@angular/core';
import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AdminApi } from './admin-api';
import { pages } from './catalog';
@Component({changeDetection:ChangeDetectionStrategy.Eager,selector:'app-shell',imports:[RouterOutlet,RouterLink,RouterLinkActive],template:`
<a class="skip" href="#content">Skip to content</a><div class="workspace" [class.navopen]="open"><aside id="nav"><a routerLink="/dashboard" class="brandplate" aria-label="Nexora ERP dashboard"><img src="assets/brand/nexora.png" alt="Nexora ERP"></a>
<nav aria-label="Administration"><a routerLink="/dashboard" routerLinkActive="active" (click)="open=false">Dashboard</a>
@for(group of groups;track group){@if(visible(group).length){<small>{{group}}</small>@for(p of visible(group);track p.path){<a [routerLink]="'/'+p.path" routerLinkActive="active" (click)="open=false">{{p.title}}</a>}}}<small>Finance</small>
<a routerLink="/customers/invoices" (click)="open=false">Customer invoices</a>
<a routerLink="/vendors/vendors" (click)="open=false">Vendors</a>
<a routerLink="/vendors/bills" (click)="open=false">Vendor bills</a>
<a routerLink="/accounting/chart-of-accounts" (click)="open=false">Chart of accounts</a>
<a routerLink="/accounting/journal-entries" (click)="open=false">Journal entries</a>
<a routerLink="/admin-reporting/partner-ledger" (click)="open=false">Financial reports</a>
</nav></aside>
<div class="body"><header class="top"><button class="navtoggle" aria-controls="nav" [attr.aria-expanded]="open" (click)="open=!open">Menu</button><strong>Admin panel</strong><span>{{api.rights()['user_name']}}</span><button (click)="signOut()">Sign out</button></header><main id="content" tabindex="-1"><router-outlet/></main></div></div>`})
export class Shell{
  api=inject(AdminApi);router=inject(Router);open=false;
  groups=[...new Set(pages.map(p=>p.group))];
  visible(group:string){return pages.filter(p=>p.group===group && (!p.permission || this.api.rights()['admin_manage_'+p.permission]));}
  signOut(){this.api.logout();void this.router.navigateByUrl('/login');}
}
