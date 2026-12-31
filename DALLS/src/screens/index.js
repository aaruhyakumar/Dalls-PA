import { lazy } from 'react';

// Eagerly loaded — needed on first paint
import SplashScreen from './01_SplashScreen';
import LogInScreen from './05_LogInScreen';
import TodayDashboardScreen from './10_TodayDashboardScreen';

// Lazily loaded — only bundled when first navigated to
const LandingSlidesScreen = lazy(() => import('./02_LandingSlidesScreen'));
const LandingFinalScreen = lazy(() => import('./03_LandingFinalScreen'));
const SignUpScreen = lazy(() => import('./04_SignUpScreen'));
const VerifyCodeScreen = lazy(() => import('./06_VerifyCodeScreen'));
const ForgotPasswordScreen = lazy(() => import('./07_ForgotPasswordScreen'));
const NewPasswordScreen = lazy(() => import('./08_NewPasswordScreen'));
const WelcomePermissionsScreen = lazy(() => import('./09_WelcomePermissionsScreen'));
const TalkToDallsScreen = lazy(() => import('./11_TalkToDallsScreen'));
const VoiceCaptureScreen = lazy(() => import('./12_VoiceCaptureScreen'));
const TaskDetailScreen = lazy(() => import('./13_TaskDetailScreen'));
const PlanTimetableScreen = lazy(() => import('./14_PlanTimetableScreen'));
const ReplanProposalScreen = lazy(() => import('./15_ReplanProposalScreen'));
const AreasProjectsScreen = lazy(() => import('./16_AreasProjectsScreen'));
const DecisionChallengeScreen = lazy(() => import('./17_DecisionChallengeScreen'));
const DecisionsIdeasScreen = lazy(() => import('./18_DecisionsIdeasScreen'));
const LogReviewScreen = lazy(() => import('./19_LogReviewScreen'));
const StudyTrackerScreen = lazy(() => import('./20_StudyTrackerScreen'));
const FocusSessionScreen = lazy(() => import('./21_FocusSessionScreen'));
const MorningEveningScreen = lazy(() => import('./22_MorningEveningScreen'));
const OverwhelmExamScreen = lazy(() => import('./23_OverwhelmExamScreen'));
const NotificationsScreen = lazy(() => import('./24_NotificationsScreen'));
const SettingsScreen = lazy(() => import('./25_SettingsScreen'));
const RoutineSetupScreen = lazy(() => import('./26_RoutineSetupScreen'));
const AddEditTaskScreen = lazy(() => import('./27_AddEditTaskScreen'));
const AllTasksInboxScreen = lazy(() => import('./28_AllTasksInboxScreen'));
const SnoozeSkipScreen = lazy(() => import('./29_SnoozeSkipScreen'));
const DoneLogScreen = lazy(() => import('./30_DoneLogScreen'));
const StatesGalleryScreen = lazy(() => import('./31_StatesGalleryScreen'));
const PromisesWaitingScreen = lazy(() => import('./32_PromisesWaitingScreen'));
const ProjectEventDetailScreen = lazy(() => import('./33_ProjectEventDetailScreen'));
const GoalsScreen = lazy(() => import('./34_GoalsScreen'));
const ReviewsScreen = lazy(() => import('./35_ReviewsScreen'));
const MorningBriefingScreen = lazy(() => import('./36_MorningBriefingScreen'));
const UrgentReminderScreen = lazy(() => import('./37_UrgentReminderScreen'));
const ChatHistoryScreen = lazy(() => import('./38_ChatHistoryScreen'));
const HabitsScreen = lazy(() => import('./39_HabitsScreen'));
const ProfileScreen = lazy(() => import('./40_ProfileScreen'));
const InsightsScreen = lazy(() => import('./41_InsightsScreen'));
const WorkHelpersScreen = lazy(() => import('./42_WorkHelpersScreen'));
const DecisionReviewScreen = lazy(() => import('./43_DecisionReviewScreen'));
const WidgetsScreen = lazy(() => import('./44_WidgetsScreen'));
const CelebrationScreen = lazy(() => import('./45_CelebrationScreen'));
const ExpensesScreen = lazy(() => import('./46_ExpensesScreen'));

export {
  SplashScreen,
  LandingSlidesScreen,
  LandingFinalScreen,
  SignUpScreen,
  LogInScreen,
  VerifyCodeScreen,
  ForgotPasswordScreen,
  NewPasswordScreen,
  WelcomePermissionsScreen,
  TodayDashboardScreen,
  TalkToDallsScreen,
  VoiceCaptureScreen,
  TaskDetailScreen,
  PlanTimetableScreen,
  ReplanProposalScreen,
  AreasProjectsScreen,
  DecisionChallengeScreen,
  DecisionsIdeasScreen,
  LogReviewScreen,
  StudyTrackerScreen,
  FocusSessionScreen,
  MorningEveningScreen,
  OverwhelmExamScreen,
  NotificationsScreen,
  SettingsScreen,
  RoutineSetupScreen,
  AddEditTaskScreen,
  AllTasksInboxScreen,
  SnoozeSkipScreen,
  DoneLogScreen,
  StatesGalleryScreen,
  PromisesWaitingScreen,
  ProjectEventDetailScreen,
  GoalsScreen,
  ReviewsScreen,
  MorningBriefingScreen,
  UrgentReminderScreen,
  ChatHistoryScreen,
  HabitsScreen,
  ProfileScreen,
  InsightsScreen,
  WorkHelpersScreen,
  DecisionReviewScreen,
  WidgetsScreen,
  CelebrationScreen,
  ExpensesScreen,
};

export const SCREEN_MAP = {
  // Numeric keys
  '01': SplashScreen,
  '02': LandingSlidesScreen,
  '03': LandingFinalScreen,
  '04': SignUpScreen,
  '05': LogInScreen,
  '06': VerifyCodeScreen,
  '07': ForgotPasswordScreen,
  '08': NewPasswordScreen,
  '09': WelcomePermissionsScreen,
  '10': TodayDashboardScreen,
  '11': TalkToDallsScreen,
  '12': VoiceCaptureScreen,
  '13': TaskDetailScreen,
  '14': PlanTimetableScreen,
  '15': ReplanProposalScreen,
  '16': AreasProjectsScreen,
  '17': DecisionChallengeScreen,
  '18': DecisionsIdeasScreen,
  '19': LogReviewScreen,
  '20': StudyTrackerScreen,
  '21': FocusSessionScreen,
  '22': MorningEveningScreen,
  '23': OverwhelmExamScreen,
  '24': NotificationsScreen,
  '25': SettingsScreen,
  '26': RoutineSetupScreen,
  '27': AddEditTaskScreen,
  '28': AllTasksInboxScreen,
  '29': SnoozeSkipScreen,
  '30': DoneLogScreen,
  '31': StatesGalleryScreen,
  '32': PromisesWaitingScreen,
  '33': ProjectEventDetailScreen,
  '34': GoalsScreen,
  '35': ReviewsScreen,
  '36': MorningBriefingScreen,
  '37': UrgentReminderScreen,
  '38': ChatHistoryScreen,
  '39': HabitsScreen,
  '40': ProfileScreen,
  '41': InsightsScreen,
  '42': WorkHelpersScreen,
  '43': DecisionReviewScreen,
  '44': WidgetsScreen,
  '45': CelebrationScreen,
  '46': ExpensesScreen,

  // Semantic aliases
  splash: SplashScreen,
  'landing-slides': LandingSlidesScreen,
  'landing-final': LandingFinalScreen,
  signup: SignUpScreen,
  login: LogInScreen,
  'verify-code': VerifyCodeScreen,
  'forgot-password': ForgotPasswordScreen,
  'new-password': NewPasswordScreen,
  'welcome-permissions': WelcomePermissionsScreen,
  welcome: WelcomePermissionsScreen,
  today: TodayDashboardScreen,
  'talk-to-dalls': TalkToDallsScreen,
  talk: TalkToDallsScreen,
  'voice-capture': VoiceCaptureScreen,
  'task-detail': TaskDetailScreen,
  plan: PlanTimetableScreen,
  replan: ReplanProposalScreen,
  areas: AreasProjectsScreen,
  'decision-challenge': DecisionChallengeScreen,
  'decisions-ideas': DecisionsIdeasScreen,
  'log-review': LogReviewScreen,
  'study-tracker': StudyTrackerScreen,
  'focus-session': FocusSessionScreen,
  'morning-evening': MorningEveningScreen,
  'overwhelm-exam': OverwhelmExamScreen,
  notifications: NotificationsScreen,
  settings: SettingsScreen,
  'routine-setup': RoutineSetupScreen,
  'add-task': AddEditTaskScreen,
  'all-tasks': AllTasksInboxScreen,
  'snooze-skip': SnoozeSkipScreen,
  'done-log': DoneLogScreen,
  'states-gallery': StatesGalleryScreen,
  promises: PromisesWaitingScreen,
  'project-detail': ProjectEventDetailScreen,
  goals: GoalsScreen,
  reviews: ReviewsScreen,
  briefing: MorningBriefingScreen,
  'urgent-reminder': UrgentReminderScreen,
  'chat-history': ChatHistoryScreen,
  habits: HabitsScreen,
  profile: ProfileScreen,
  insights: InsightsScreen,
  'work-helpers': WorkHelpersScreen,
  'decision-review': DecisionReviewScreen,
  widgets: WidgetsScreen,
  celebration: CelebrationScreen,
  expenses: ExpensesScreen,
};
