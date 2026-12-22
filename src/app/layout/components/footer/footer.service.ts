import { Injectable } from '@angular/core';
import { FooterLinkGroup } from '../../../core/models/layout.model';

@Injectable({
  providedIn: 'root',
})
export class FooterService {
  readonly linkGroups: FooterLinkGroup[] = [
    {
      title: 'Product',
      links: [
        { label: 'Features', href: '#features' },
        { label: 'Dashboard', href: '#dashboard' },
        { label: 'Pricing', href: '#pricing' },
        { label: 'Integrations', href: '#integrations' },
      ],
    },
    {
      title: 'Company',
      links: [
        { label: 'About us', href: '#about' },
        { label: 'Contact', href: '#contact' },
        { label: 'Support', href: '#support' },
        { label: 'Partners', href: '#partners' },
      ],
    },
    {
      title: 'Resources',
      links: [
        { label: 'Documentation', href: '#docs' },
        { label: 'Help center', href: '#help' },
        { label: 'API reference', href: '#api' },
        { label: 'Status', href: '#status' },
      ],
    },
    {
      title: 'Legal',
      links: [
        { label: 'Privacy policy', href: '#privacy' },
        { label: 'Terms of service', href: '#terms' },
        { label: 'SLA', href: '#sla' },
      ],
    },
  ];
}
