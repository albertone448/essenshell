export interface ProfileRow {
  id: string;
  username: string | null;
  display_name: string | null;
  timezone: string;
  birth_date: string | null;
  default_alert_time: string;
  notifications_enabled: boolean;
  ontrack_daily_email_enabled: boolean;
  onboarding_completed_at: string | null;
  telegram_chat_id: number | null;
  telegram_linked_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserModuleRow {
  user_id: string;
  module_id: string;
  enabled: boolean;
  position: number;
  notifications_muted: boolean;
  created_at: string;
  updated_at: string;
}
