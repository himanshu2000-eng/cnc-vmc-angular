import { ChangeDetectorRef, ChangeDetectionStrategy } from '@angular/core';
import { Component, ElementRef, OnDestroy, AfterViewInit, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AdminApi } from './admin-api';

interface Widget { render(el:HTMLElement, options:object):string; reset(id:string):void; remove(id:string):void; }
declare global {interface Window {turnstile?:Widget}}
@Component({changeDetection:ChangeDetectionStrategy.Eager,selector:'app-login',imports:[FormsModule,RouterLink],templateUrl:'./login.html'})
export class Login implements AfterViewInit, OnDestroy {
  private cd=inject(ChangeDetectorRef);
  private api=inject(AdminApi);private router=inject(Router);private route=inject(ActivatedRoute);
  mode=this.route.snapshot.data['mode'] as 'login'|'forgot'|'reset';
  email='';password='';confirm='';otp='';authOtp='';challenge='';qr='';activate=false;
  busy=false;error='';notice='';siteKey='';captcha='';ready=false;
  private widget='';private destroyed=false;
  @ViewChild('captchaBox') box!:ElementRef<HTMLElement>;
  async ngAfterViewInit(){
    try{
      const config=await this.api.call('browser-auth/config');
      this.siteKey=config['site_key'];
      if(this.siteKey){
        if(!window.turnstile)await new Promise<void>((resolve,reject)=>{
          const script=document.createElement('script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
          script.onload=()=>resolve();script.onerror=()=>reject(new Error('Could not load verification. Reload to retry.'));document.head.appendChild(script);
        });
        if(!this.destroyed)this.widget=window.turnstile!.render(this.box.nativeElement,{sitekey:this.siteKey,callback:(value:string)=>this.captcha=value,'expired-callback':()=>this.captcha=''});
      }
      this.ready=true;
    }catch(e){this.error=e instanceof Error?e.message:'API unavailable.';}finally{this.cd.markForCheck();}
  }
  ngOnDestroy(){this.destroyed=true;if(this.widget)window.turnstile?.remove(this.widget);}
  async submit(){
    if(this.busy || !this.ready)return;
    this.error='';this.notice='';this.busy=true;
    try{
      if(this.challenge){
        const r=await this.api.call('browser-auth/verify',{challenge:this.challenge,auth_otp:this.authOtp,otp:this.otp});
        this.api.store(r['login_token']);await this.api.loadRights();await this.router.navigateByUrl('/dashboard');return;
      }
      if(this.siteKey&&!this.captcha)throw new Error('Complete the verification challenge.');
      const captcha={turnstile_token:this.captcha};
      if(this.mode==='forgot'){
        await this.api.call('browser-auth/forgot',{email:this.email,...captcha});
        this.notice='If the address is registered, check your email for a reset link.';
      }else if(this.mode==='reset'){
        const token=this.route.snapshot.queryParamMap.get('token');
        if(!token)throw new Error('Open the reset link from your email.');
        if(this.password!==this.confirm)throw new Error('The passwords must match.');
        await this.api.call('browser-auth/reset',{token,password:this.password,...captcha});
        this.password=this.confirm='';this.notice='Password updated. You can now sign in.';
      }else{
        const r=await this.api.call('browser-auth/login',{email:this.email,password:this.password,...captcha});
        this.challenge=r['challenge'];this.activate=r['activate'];this.qr=r['qr_code'];this.password='';
      }
    }catch(e){this.error=e instanceof Error?e.message:'Sign-in failed.';}
    finally{this.cd.markForCheck();this.busy=false;if(this.widget){window.turnstile?.reset(this.widget);this.captcha='';}}
  }
}
