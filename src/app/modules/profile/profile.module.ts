import { NgModule } from '@angular/core';
import { SharedModule } from '../../shared/shared.module';
import { MyProfileComponent } from './my-profile.component';
import { ProfileRoutingModule } from './profile-routing.module';

@NgModule({
  declarations: [MyProfileComponent],
  imports: [SharedModule, ProfileRoutingModule],
})
export class ProfileModule {}
