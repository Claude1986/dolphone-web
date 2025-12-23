export interface User {
  id: string;
  email: string;
  display_name: string | null;
  photo_url: string | null;
  is_pro: boolean;
  is_active: boolean;
  created_at: string;
  last_login_at: string;
}

export interface Subscription {
  status: "free" | "active" | "trialing" | "canceled" | "expired" | "past_due";
  is_pro: boolean;
  product_id?: string;
  platform?: "ios" | "android" | "web";
  expires_at?: string;
  purchased_at?: string;
  is_trial?: boolean;
  is_auto_renew?: boolean;
  limits: {
    monthly_seconds: number;
    max_session_seconds: number;
  };
}

export interface Usage {
  cycle_start: string;
  total_seconds: number;
  session_count: number;
  limit_seconds: number;
  remaining_seconds: number;
  usage_percent: number;
  is_pro: boolean;
}

export interface Session {
  id: string;
  session_type: string;
  status: "active" | "completed" | "cancelled";
  duration_seconds: number;
  created_at: string;
  ended_at?: string;
}

export interface Settings {
  language: string;
  theme: "light" | "dark" | "system";
  push_enabled: boolean;
  email_enabled: boolean;
  upload_recordings: boolean;  // Whether to upload recordings to server (default: true)
}
