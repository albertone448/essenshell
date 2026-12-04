import { type CategoryName } from '@/core/theme';

export type OnTrackCategoryColor = CategoryName;
export type OnTrackItemKind = 'task' | 'event';
export type OnTrackCadence = 'routine' | 'punctual';
export type OnTrackItemStatus = 'pending' | 'completed' | 'omitted' | 'expired';
export type OnTrackAlertUnit = 'minutes' | 'hours' | 'days';
export type OnTrackAlertStatus = 'pending' | 'sent' | 'cancelled' | 'failed';

export interface OnTrackAlertConfig {
  unit: OnTrackAlertUnit;
  value: number;
  /** Optional HH:mm override for day-based alerts; null inherits the user's default_alert_time. */
  at_time: string | null;
}

export interface OnTrackType {
  id: string;
  user_id: string;
  name: string;
  color: OnTrackCategoryColor;
  default_rrule: string | null;
  default_time: string | null;
  default_alerts: OnTrackAlertConfig[];
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface OnTrackSeries {
  id: string;
  user_id: string;
  kind: OnTrackItemKind;
  title: string;
  notes: string | null;
  type_id: string | null;
  rrule: string;
  dtstart: string;
  due_time: string | null;
  alerts_config: OnTrackAlertConfig[];
  cadence: OnTrackCadence;
  is_daily: boolean;
  materialized_until: string | null;
  created_at: string;
  updated_at: string;
}

export interface OnTrackCalendarSubscription {
  id: string;
  user_id: string;
  name: string;
  feed_url: string;
  type_id: string | null;
  default_alerts: OnTrackAlertConfig[];
  enabled: boolean;
  last_synced_at: string | null;
  last_sync_status: 'ok' | 'error' | null;
  last_sync_error: string | null;
  created_at: string;
  updated_at: string;
}

export interface OnTrackItem {
  id: string;
  user_id: string;
  series_id: string | null;
  occurrence_date: string | null;
  subscription_id: string | null;
  external_uid: string | null;
  kind: OnTrackItemKind;
  title: string;
  notes: string | null;
  type_id: string | null;
  due_date: string | null;
  due_time: string | null;
  alerts_config: OnTrackAlertConfig[];
  cadence: OnTrackCadence;
  is_daily: boolean;
  status: OnTrackItemStatus;
  completed_at: string | null;
  omitted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface OnTrackAlert {
  id: string;
  user_id: string;
  item_id: string;
  offset_unit: OnTrackAlertUnit;
  offset_value: number;
  at_time: string | null;
  fire_at: string;
  status: OnTrackAlertStatus;
  sent_at: string | null;
  telegram_message_id: number | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface OnTrackHomeSummaryCounts {
  overdue_count: number;
  today_tasks_count: number;
  today_events_count: number;
}
