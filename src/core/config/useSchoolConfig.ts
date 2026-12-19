import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../api/apiClient';
import { API_ENDPOINTS } from '../api/apiEndpoints';
import { useAuth } from '../auth';
import type { SocialLinks } from '../brand/BrandConfig';

// School Settings → Parent App values (GET /parentConfig/app). Every rule is
// also enforced by the server; the app uses these to hide buttons and explain
// limits up front. Defaults are the app's behaviour before the settings
// existed, so an older backend (or a failed call) changes nothing.
// "null" values mean "use the brand config".

export interface ParentAppBreak {
  afterPeriod: number;
  label: string;
  startTime: string;
  endTime: string;
}

export interface MessageHours {
  enabled: boolean;
  start: string;
  end: string;
}

export interface SchoolConfig {
  homeworkDays: number;
  examScheduleMonths: number;
  circularAckEnabled: boolean;
  homeworkCompleteEnabled: boolean;
  timetableShowTeacher: boolean;
  timetableBreaks: ParentAppBreak[] | null;
  leaveDaysBack: number;
  leaveDaysAhead: number;
  leaveMaxDays: number;
  messageEnabled: boolean;
  messageAttachments: boolean;
  messageHours: MessageHours;
  onlinePayment: 'build' | 'on' | 'off';
  socialLinks: SocialLinks | null;
}

export const DEFAULT_SCHOOL_CONFIG: SchoolConfig = {
  homeworkDays: 10,
  examScheduleMonths: 2,
  circularAckEnabled: true,
  homeworkCompleteEnabled: true,
  timetableShowTeacher: true,
  timetableBreaks: null,
  leaveDaysBack: 0,
  leaveDaysAhead: 0,
  leaveMaxDays: 0,
  messageEnabled: true,
  messageAttachments: true,
  messageHours: { enabled: false, start: '07:00', end: '20:00' },
  onlinePayment: 'build',
  socialLinks: null,
};

export const SCHOOL_CONFIG_QUERY_KEY = ['parentAppConfig'];

export const useSchoolConfig = (): SchoolConfig => {
  const { isAuthenticated, userData } = useAuth();
  const { data } = useQuery({
    // Per school, so a login to another school never reuses this config.
    queryKey: [...SCHOOL_CONFIG_QUERY_KEY, userData?.dbname || ''],
    enabled: !!isAuthenticated,
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<SchoolConfig> => {
      try {
        const res = await apiClient.get(API_ENDPOINTS.PARENT_CONFIG.APP);
        const body: any = res?.data;
        if (!body?.status || !body.data) return DEFAULT_SCHOOL_CONFIG;
        return { ...DEFAULT_SCHOOL_CONFIG, ...body.data };
      } catch {
        return DEFAULT_SCHOOL_CONFIG;
      }
    },
  });
  return data || DEFAULT_SCHOOL_CONFIG;
};

/** Null when inside the allowed hours (or hours are off), else the reason. */
export const messageHoursBlock = (hours: MessageHours | undefined, now = new Date()): string | null => {
  if (!hours?.enabled) return null;
  const ist = new Date(now.getTime() + (5.5 * 60 + now.getTimezoneOffset()) * 60000);
  const t = `${String(ist.getHours()).padStart(2, '0')}:${String(ist.getMinutes()).padStart(2, '0')}`;
  const { start, end } = hours;
  const inside = start <= end ? t >= start && t < end : t >= start || t < end;
  return inside ? null : `Messages can be sent only between ${start} and ${end}.`;
};
