export interface AccountSettingsState {
  presenceVisibility: 'public' | 'friends' | 'private';
  notificationsEnabled: boolean;
  diaryNotifications: boolean;
  socialNotifications: boolean;
}

export interface WorkosSecuritySummary {
  configured: boolean;
  authProvider: 'local' | 'workos_authkit';
  blueprintId: string;
  spriteId: string;
  auditCount: number;
}
