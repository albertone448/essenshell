export interface ProfileRow {
  id: string;
  username: string | null;
  display_name: string | null;
  timezone: string;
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
  created_at: string;
  updated_at: string;
}
