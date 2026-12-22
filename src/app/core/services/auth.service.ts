import { Injectable, computed, inject } from '@angular/core';
import { AdminApi } from '../../admin-api';
@Injectable({providedIn:'root'})
export class AuthService {
  private api=inject(AdminApi);
  currentUser=computed(()=>({id:this.api.rights()['user_id'],type:'admin',stationName:'',profileImageUrl:null}));
  fuelStationId=computed<number|null>(()=>null);
  getStoredFuelStationId(){return null;}
  hasPermission(name:string){return !!this.api.rights()[name];}
  canManagePayments=()=>this.hasPermission('admin_manage_subscription');
  canManageBills=this.canManagePayments;
  canManageInvoices=this.canManagePayments;
}
