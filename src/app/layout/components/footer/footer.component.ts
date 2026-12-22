import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FooterLinkGroup } from '../../../core/models/layout.model';
import { FooterService } from './footer.service';

@Component({
  selector: 'app-footer',
  templateUrl: './footer.component.html',
  styleUrl: './footer.component.scss',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FooterComponent {
  readonly footerService = inject(FooterService);
  readonly currentYear = new Date().getFullYear();
  readonly linkGroups: FooterLinkGroup[] = this.footerService.linkGroups;
}
