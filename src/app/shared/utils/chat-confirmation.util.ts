import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { CloakroomInviteEntityType } from '../../core/services/cloakroom-invite.service';
import { ConfirmModalComponent } from '../components/confirm-modal/confirm-modal.component';

export type ChatMemberAction = 'invite' | 'activate' | 'deactivate' | 'remove';

interface ChatConfirmConfig {
  title: string;
  message: string;
  entityName?: string | null;
  messageSuffix?: string;
  confirmLabel: string;
  cancelLabel?: string;
  variant: 'destructive' | 'primary' | 'success' | 'warning';
  iconName: string;
}

function openChatConfirmModal(modalService: NgbModal, config: ChatConfirmConfig): Promise<boolean> {
  const modalRef = modalService.open(ConfirmModalComponent, {
    centered: true,
    backdrop: 'static',
    keyboard: true,
  });
  modalRef.componentInstance.title = config.title;
  modalRef.componentInstance.message = config.message;
  modalRef.componentInstance.entityName = config.entityName ?? null;
  modalRef.componentInstance.messageSuffix = config.messageSuffix ?? '';
  modalRef.componentInstance.confirmLabel = config.confirmLabel;
  modalRef.componentInstance.cancelLabel = config.cancelLabel ?? 'Cancel';
  modalRef.componentInstance.variant = config.variant;
  modalRef.componentInstance.iconName = config.iconName;

  return modalRef.result.then((confirmed) => Boolean(confirmed)).catch(() => false);
}

/**
 * Shows a confirmation modal before enabling or disabling chat on a subscription.
 */
export function confirmSubscriptionChatToggle(
  modalService: NgbModal,
  nextEnableChat: boolean,
): Promise<boolean> {
  if (nextEnableChat) {
    return openChatConfirmModal(modalService, {
      title: 'Enable Chat Workspace?',
      message:
        'Enabling Chat for this subscription activates the Cloakroom Chat workspace for your station, allowing your team, customers, and vendors to log in, collaborate, and communicate in real time.',
      confirmLabel: 'Enable Chat',
      variant: 'primary',
      iconName: 'message-circle',
    });
  }

  return openChatConfirmModal(modalService, {
    title: 'Disable Chat Workspace?',
    message:
      'Warning: Disabling Chat for this subscription will turn off the Cloakroom Chat workspace for the entire station. All users, customers, and vendors will no longer be part of the active workspace and will not be able to log into or use Chat until it is enabled again.',
    confirmLabel: 'Disable Chat',
    variant: 'warning',
    iconName: 'alert-triangle',
  });
}

/**
 * Shows a confirmation modal for user, customer, or vendor chat actions
 * (invite, activate, deactivate, or remove).
 */
export function confirmMemberChatAction(
  modalService: NgbModal,
  options: {
    action: ChatMemberAction;
    entityType: CloakroomInviteEntityType;
    displayName: string;
  },
): Promise<boolean> {
  const { action, entityType, displayName } = options;
  const targetLabel = entityType === 'user' ? 'user' : entityType;

  switch (action) {
    case 'invite':
      return openChatConfirmModal(modalService, {
        title: 'Invite to Chat?',
        message: `Inviting `,
        entityName: displayName,
        messageSuffix:
          ` to Chat will add this ${targetLabel} to your station's Cloakroom Chat workspace so they can log in, receive updates, and communicate in real time with your team.`,
        confirmLabel: 'Invite',
        variant: 'primary',
        iconName: 'mail',
      });
    case 'activate':
      return openChatConfirmModal(modalService, {
        title: 'Activate Chat Access?',
        message: `Turning Chat ON for `,
        entityName: displayName,
        messageSuffix:
          ' will restore their access to the Cloakroom Chat workspace so they can log in and send or receive messages with your team.',
        confirmLabel: 'Turn On',
        variant: 'success',
        iconName: 'message-circle',
      });
    case 'deactivate':
      return openChatConfirmModal(modalService, {
        title: 'Deactivate Chat Access?',
        message: `Warning: Turning Chat OFF for `,
        entityName: displayName,
        messageSuffix:
          ` will suspend this ${targetLabel}'s access to the Chat workspace. They will not be able to log into or use the Chat workspace until access is turned back ON.`,
        confirmLabel: 'Turn Off',
        variant: 'warning',
        iconName: 'alert-triangle',
      });
    case 'remove':
      return openChatConfirmModal(modalService, {
        title: 'Remove from Chat?',
        message: `Warning: If you remove `,
        entityName: displayName,
        messageSuffix:
          ' from the Chat workspace, they will no longer be a part of this Chat workspace and will not be able to log into the workspace unless they are re-invited.',
        confirmLabel: 'Remove',
        variant: 'destructive',
        iconName: 'alert-triangle',
      });
  }
}
