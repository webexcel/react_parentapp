export const ROUTES = {
  // Auth
  LOGIN: 'Login',
  OTP: 'OTP',
  PASSWORD: 'Password',
  CREATE_PASSWORD: 'CreatePassword',

  // Main App
  MAIN_TABS: 'MainTabs',
  DASHBOARD: 'Dashboard',
  HOMEWORK: 'Homework',
  HOMEWORK_DETAIL: 'HomeworkDetail',
  MARKS: 'Marks',
  REPORT_CARD: 'ReportCard',
  CHAT: 'Chat',
  PROFILE: 'Profile',
  NOTIFICATION_SETTINGS: 'NotificationSettings',

  // Feature Screens
  CIRCULARS: 'Circulars',
  CIRCULAR_DETAIL: 'CircularDetail',
  ATTENDANCE: 'Attendance',
  EXAM_SCHEDULE: 'ExamSchedule',
  CALENDAR: 'Calendar',
  FEE_DETAILS: 'FeeDetails',
  PAYMENT_WEBVIEW: 'PaymentWebView',
  PAYMENT_PROCESSING: 'PaymentProcessing',
  PAYMENT_RESULT: 'PaymentResult',
  GALLERY: 'Gallery',
  TIMETABLE: 'Timetable',

  // Parent Message
  PARENT_MESSAGES: 'ParentMessages',
  SEND_MESSAGE: 'SendMessage',

  // Leave Letter
  LEAVE_LETTER: 'LeaveLetter',

  // MCQ tests
  MCQ_TESTS: 'McqTests',
  MCQ_EXAM: 'McqExam',
  MCQ_RESULT: 'McqResult',

  // Star Rewards
  STARS: 'Stars',

  // Change Password
  CHANGE_PASSWORD: 'ChangePassword',
} as const;

export type RouteName = (typeof ROUTES)[keyof typeof ROUTES];
