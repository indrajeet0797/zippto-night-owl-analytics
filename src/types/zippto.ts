export type CityName = 'Bengaluru' | 'Mumbai' | 'Gurugram' | 'Hyderabad';
export type HourBandFilter = 'all' | 'night' | 'day';
export type ExpGroupFilter = 'All' | 'free_delivery' | 'control';
export type NavTab =
  | 'dashboard'
  | 'quality'
  | 'economics'
  | 'questions'
  | 'experiment'
  | 'memo'
  | 'judgment'
  | 'bonus';

export interface WeekMeta {
  week: number;
  label: string;
  range: string;
  post: boolean;
}

export interface CitySpellingRow {
  raw: string;
  canonical: string;
  rows: number;
  was_dirty: boolean;
}

export interface DataQualityIssue {
  id: string;
  issue: string;
  rows_affected: number;
  severity: 'Critical' | 'High' | 'Medium';
  why_it_matters: string;
  fix: string;
}

export interface WaterfallStep {
  stage: string;
  count: number;
  delta: number;
  note: string;
}

export interface QuestionItem {
  id: number;
  question: string;
  answer: string;
  detail: string;
  sql: string;
  value: unknown;
}

export interface UnitEconBlock {
  orders: number;
  gmv: number;
  discount: number;
  delivery_fee: number;
  refunds: number;
  net_revenue: number;
  rider_cost: number;
  packaging_cost: number;
  night_store_cost: number;
  cm_total: number;
  cm_per_order: number;
  cm_per_order_incl_22pct_refund: number;
  cm_per_order_incl_full_refund: number;
  gmv_per_order: number;
  discount_per_order: number;
  fee_per_order: number;
  net_rev_per_order: number;
  rider_per_order: number;
  pkg_per_order: number;
  store_per_order: number;
  on_time_pct: number;
  refund_rate_pct: number;
  city?: string;
  night_stores?: number;
  store_nights?: number;
  zero_order_nights?: number;
  orders_per_store_night?: number;
}

export interface HourlyUE {
  hour: number;
  label: string;
  band: 'night' | 'day';
  orders: number;
  gmv: number;
  aov: number;
  net_rev_per_order: number;
  rider_cost: number;
  pkg_cost: number;
  store_cost_per_order: number;
  cm_pre_store_per_order: number;
  cm_per_order: number;
  on_time_pct: number;
  refund_rate_pct: number;
}

export interface PromoRow {
  band: 'night' | 'day';
  promo_code: string;
  orders: number;
  share_pct: number;
  avg_discount: number;
  avg_gmv: number;
  avg_cm_pre_store: number;
}

export interface StoreDrilldownRow {
  store_id: string;
  city: string;
  night_enabled: boolean;
  night_orders: number;
  day_orders: number;
  total_orders: number;
  orders_per_store_night: number;
  zero_order_nights: number;
  night_cm_per_order: number | null;
  night_cm_total: number;
  night_aov: number;
  night_on_time_pct: number;
  day_cm_per_order: number;
  night_store_cost: number;
}

export interface StatTestResult {
  treatment: number;
  control: number;
  diff: number;
  pct_lift: number;
  se: number;
  z: number;
  p_value: number;
  ci_low: number;
  ci_high: number;
  significant: boolean;
  n_treatment: number;
  n_control: number;
}

export interface WeeklyNoveltyRow {
  week: number;
  week_label: string;
  date_label: string;
  treat_orders: number;
  ctrl_orders: number;
  treat_per_user: number;
  ctrl_per_user: number;
  lift_pct: number;
  ci_low_pct: number;
  ci_high_pct: number;
  treat_aov: number;
  ctrl_aov: number;
  treat_cm_var: number;
  ctrl_cm_var: number;
}

export interface CityExperimentRow {
  city: string;
  treat_users: number;
  ctrl_users: number;
  treat_orders: number;
  ctrl_orders: number;
  treat_per_user: number;
  ctrl_per_user: number;
  lift_pct: number;
  p_value: number;
  ci_low_pct: number;
  ci_high_pct: number;
}

export interface ForecastRow {
  week: number;
  week_label: string;
  date_label: string;
  actual_orders: number | null;
  forecast_orders: number | null;
  low_orders: number | null;
  high_orders: number | null;
  gmv: number;
  cm_total: number;
  cm_per_order: number;
  is_forecast: boolean;
}

export interface CubeRow {
  c: string;
  w: number;
  b: 'night' | 'day';
  g: string;
  p: number;
  o: number;
  gmv: number;
  d: number;
  f: number;
  ref: number;
  nr: number;
  rc: number;
  ot: number;
  cmp: number;
  uc: number;
  r2: number;
}

export interface HourlyCityRow {
  c: string;
  h: number;
  g: string;
  o: number;
  gmv: number;
  d: number;
  f: number;
  ref: number;
  nr: number;
  rc: number;
  ot: number;
  cmp: number;
}

export interface ZipptoDataset {
  meta: {
    generated_at: string;
    start_date: string;
    launch_date: string;
    end_date: string;
    total_weeks: number;
    post_launch_weeks: number;
    post_launch_nights: number;
    total_customers: number;
    total_stores: number;
    night_enabled_stores: number;
    total_riders: number;
    cost_sheet: {
      gross_margin_on_goods: number;
      packaging_cost_per_order: number;
      night_store_cost_per_store_per_night_inr: number;
      notes: string;
    };
    rider_cost_by_hour: Record<string, number>;
    cities: CityName[];
    weeks: WeekMeta[];
  };
  data_quality: {
    raw_rows: number;
    unique_order_ids: number;
    duplicate_rows_removed: number;
    exact_full_row_dups: number;
    cross_format_dups: number;
    dup_breakdown_by_status: Record<string, number>;
    raw_utc_rows: number;
    raw_ist_rows: number;
    utc_shifted_across_midnight: number;
    utc_flipped_night_day_all: number;
    utc_flipped_night_day_post_launch: number;
    dirty_city_rows: number;
    raw_test_rows: number;
    test_rows_after_dedup: number;
    test_delivered_removed: number;
    test_cancelled_removed: number;
    cancelled_non_test_removed: number;
    refund_rows_after_dedup: number;
    refund_rows_matched: number;
    refund_rows_unmatched: number;
    cleaned_delivered_all_weeks: number;
    cleaned_delivered_pre_launch: number;
    cleaned_delivered_post_launch: number;
    cleaned_delivered_post_night: number;
    cleaned_delivered_post_day: number;
    city_store_mismatches: number;
    total_night_stores: number;
    post_launch_nights: number;
    total_store_nights: number;
    zero_order_store_nights: number;
    zero_order_by_city: Record<string, number>;
    city_spellings: CitySpellingRow[];
    waterfall: WaterfallStep[];
    issues: DataQualityIssue[];
  };
  questions: QuestionItem[];
  unit_economics: {
    night: UnitEconBlock;
    day: UnitEconBlock;
    night_excl_zero_nights: UnitEconBlock;
    by_city_night: UnitEconBlock[];
    by_city_day: UnitEconBlock[];
    hourly: HourlyUE[];
    promo_breakdown: PromoRow[];
    breakeven_orders_per_store_night: number;
    avg_night_orders_per_store_night: number;
    avg_night_cm_pre_store: number;
    total_night_store_cost: number;
    store_drilldown: StoreDrilldownRow[];
  };
  experiment: {
    srm: {
      free_delivery_users: number;
      control_users: number;
      share_free_pct: number;
      chi2: number;
      p_value: number;
      passed: boolean;
    };
    city_balance: {
      city: string;
      free_delivery: number;
      control: number;
      free_delivery_pct: number;
      control_pct: number;
    }[];
    pre_launch_balance: {
      day_orders_per_user: StatTestResult;
      day_gmv_per_user: StatTestResult;
    };
    delivery_fee_check: {
      free_delivery_avg_fee: number;
      control_avg_fee: number;
    };
    metrics: {
      orders_per_user: StatTestResult;
      conversion_rate: StatTestResult;
      frequency_converters: StatTestResult;
      repeat_rate_converters: StatTestResult;
      aov_gmv: StatTestResult;
      cm_pre_store_per_order: StatTestResult;
      cm_pre_store_per_user: StatTestResult;
      night_gmv_per_user: StatTestResult;
      day_post_orders_per_user: StatTestResult;
      day_did_orders_per_user: StatTestResult;
    };
    weekly_novelty: WeeklyNoveltyRow[];
    by_city: CityExperimentRow[];
  };
  bonus: {
    habit_check: {
      night_adopters_count: number;
      day_only_count: number;
      night_adopters_pre_day_orders: number;
      night_adopters_post_day_orders: number;
      night_adopters_delta: number;
      night_adopters_pct_change: number;
      day_only_pre_day_orders: number;
      day_only_post_day_orders: number;
      day_only_delta: number;
      day_only_pct_change: number;
      did_orders_per_user: number;
      did_se: number;
      did_p_value: number;
      did_ci_low: number;
      did_ci_high: number;
      experiment_day_did: StatTestResult;
      experiment_day_post: StatTestResult;
    };
    forecast: ForecastRow[];
    forecast_stats: {
      slope_per_week: number;
      intercept: number;
      r2: number;
      residual_se: number;
      weekly_store_cost: number;
      avg_night_cm_var: number;
    };
  };
  cube: CubeRow[];
  exact_repeat_lookup: Record<string, { u: number; r2: number }>;
  hourly_city: HourlyCityRow[];
}
