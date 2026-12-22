import { ChangeDetectorRef, ChangeDetectionStrategy } from '@angular/core';
import { Component, OnInit, inject } from '@angular/core';
import { AdminApi, Row } from './admin-api';
import { label } from './catalog';
@Component({changeDetection:ChangeDetectionStrategy.Eager,selector:'app-dashboard',imports:[],template:`
<header class="pagehead"><div><small>Workspace</small><h1>Dashboard</h1></div><button (click)="load()">Refresh</button></header>
@if(error){<p class="alert" role="alert">{{error}}</p>}
@if(stats;as s){
<div class="metrics">@for(card of cards;track card.key){<article><small>{{card.name}}</small><strong>{{s[card.key]?.[card.field] ?? 0}}</strong></article>}</div>
<div class="dashgrid"><section class="panel sheet"><h2>Industries by type</h2>@for(key of types;track key){<div class="barlabel">{{label(key)}} <b>{{s['industries'].by_type[key]}}</b></div><progress [attr.aria-label]="key" [max]="s['industries'].total || 1" [value]="s['industries'].by_type[key]"></progress>}</section>
<section class="panel sheet"><h2>Subscription status</h2>@for(key of statuses;track key){<div class="statline"><span>{{label(key)}}</span><b>{{s['subscriptions'][key]}}</b></div>}</section></div>
<section class="panel sheet"><h2>Recent payments</h2><div class="scroll"><table><thead><tr><th>Industry</th><th>Reference</th><th>Amount</th><th>Status</th></tr></thead><tbody>@for(p of s['payments'].recent;track p.id){<tr><td>{{p.industry_name}}</td><td>{{p.transaction_reference || p.subscription_name || '—'}}</td><td>{{p.currency}} {{p.amount}}</td><td>{{p.status}}</td></tr>}@empty{<tr><td colspan="4">No payments recorded.</td></tr>}</tbody></table></div></section>
}@else if(!error){<p role="status">Loading dashboard…</p>}`})
export class Dashboard implements OnInit {
  private cd=inject(ChangeDetectorRef);
  api=inject(AdminApi);stats:Row|null=null;error='';label=label;
  types=['manufacturing','service','hybrid'];statuses=['draft','active','live','expiring_soon','expired','cancelled'];
  cards=[{name:'Industries',key:'industries',field:'total'},{name:'Subscriptions',key:'subscriptions',field:'total'},{name:'Expiring in 30 days',key:'subscriptions',field:'expiring_soon'},{name:'Completed payments',key:'payments',field:'completed_count'}];
  ngOnInit(){void this.load();}
  async load(){this.error='';try{this.stats=(await this.api.call('admin-dashboard-stats')).data;}catch(e){this.error=e instanceof Error?e.message:'Dashboard unavailable.';}finally{this.cd.markForCheck();}}
}
