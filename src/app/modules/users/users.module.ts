import { NgModule } from '@angular/core';
import { SharedModule } from '../../shared/shared.module';
import { UsersRoutingModule } from './users-routing.module';
import { UsersPageComponent } from './pages/users-page/users-page.component';
import { AddEditUserComponent } from './pages/users-page/add-edit-user/add-edit-user.component';
import { UserDetailComponent } from './pages/user-detail/user-detail.component';
import { AddIndustryModalComponent } from './pages/user-detail/add-industry-modal/add-industry-modal.component';
import { UsersService } from './pages/users-page/users-page.service';

@NgModule({
  declarations: [UsersPageComponent, AddEditUserComponent, UserDetailComponent, AddIndustryModalComponent],
  imports: [SharedModule, UsersRoutingModule],
  providers: [UsersService],
})
export class UsersModule {}
