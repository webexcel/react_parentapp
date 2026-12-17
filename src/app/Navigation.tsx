import React from 'react';
import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {useAuth} from '../core/auth';
import {ROUTES} from '../core/constants';
import {Spinner, Icon} from '../design-system';
import {useTheme} from '../design-system/theme/ThemeContext';
import {useAuthType} from '../core/brand';
import {useMenuAccess} from '../core/menu';
import {navigationRef} from './navigationRef';
import {DrawerProvider} from './components';

// Auth Screens
import {LoginScreen, OtpScreen, PasswordScreen, CreatePasswordScreen} from '../modules/auth';

// Main Screens
import {DashboardScreen} from '../modules/dashboard';
import {HomeworkScreen, HomeworkDetailScreen} from '../modules/homework';
import {ProfileScreen, NotificationSettingsScreen, ChangePasswordScreen} from '../modules/profile';

// Feature Screens
import {CircularsListScreen, CircularDetailScreen} from '../modules/circulars';
import {AttendanceScreen} from '../modules/attendance';
import {ExamScheduleScreen} from '../modules/exams';
import {FeeDetailsScreen, PaymentWebViewScreen, PaymentProcessingScreen, PaymentResultScreen} from '../modules/fees';
import {CalendarScreen} from '../modules/calendar';
import {GalleryScreen} from '../modules/gallery';
import {TimetableScreen} from '../modules/timetable';
import {ChatScreen} from '../modules/chat';
import {MarksScreen} from '../modules/marks';
import {ReportCardScreen} from '../modules/reportCard';
import {ParentMessagesScreen, SendMessageScreen} from '../modules/parentMessage';
import {LeaveLetterScreen} from '../modules/leaveLetter';
import {McqTestsScreen, McqExamScreen, McqResultScreen} from '../modules/mcq';
import {StarsScreen} from '../modules/stars';

// Stack and Tab navigators
const AuthStack = createNativeStackNavigator();
const MainStack = createNativeStackNavigator();
const PasswordSetupStack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

/**
 * Auth Navigator - Handles login flow based on brand auth type
 * Auth type can be: 'otp', 'password', or 'both'
 */
const AuthNavigator = () => {
  const authType = useAuthType();

  return (
    <AuthStack.Navigator
      screenOptions={{
        headerShown: false,
      }}>
      <AuthStack.Screen name={ROUTES.LOGIN} component={LoginScreen} />

      {/* Show OTP screen if auth type is 'otp' or 'both' */}
      {(authType === 'otp' || authType === 'both') && (
        <AuthStack.Screen name={ROUTES.OTP} component={OtpScreen} />
      )}
    </AuthStack.Navigator>
  );
};

// A tab the selected child doesn't have keeps its screen registered (so the
// screen's access guard can send the parent to the Dashboard with a message)
// but its button is hidden.
const HIDDEN_TAB = {tabBarButton: () => null};

/**
 * Bottom Tab Navigator - Shows the selected child's tabs.
 * Menus come from SchoolTree (or brand.config.json until the school is configured).
 */
const TabNavigator = () => {
  const {colors} = useTheme();
  const {isMenuEnabled, isMenuEnabledForAny: isModuleEnabled} = useMenuAccess();
  const tabOptions = (key: Parameters<typeof isMenuEnabled>[0], label: string) =>
    isMenuEnabled(key) ? {tabBarLabel: label} : {tabBarLabel: label, ...HIDDEN_TAB};

  return (
    <Tab.Navigator
      screenOptions={({route}) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          borderTopWidth: 1,
          borderTopColor: colors.border,
          paddingTop: 10,
          paddingBottom: 24,
          height: 80,
          backgroundColor: colors.surfaceLight,
        },
        tabBarIcon: ({color, size}) => {
          let iconName: any = 'home';
          if (route.name === ROUTES.DASHBOARD) iconName = 'home';
          else if (route.name === ROUTES.HOMEWORK) iconName = 'homework';
          else if (route.name === ROUTES.CIRCULARS) iconName = 'campaign';
          else if (route.name === ROUTES.CHAT) iconName = 'chat';
          else if (route.name === ROUTES.PROFILE) iconName = 'profile';

          return <Icon name={iconName} size={size} color={color} />;
        },
      })}>
      {/* Dashboard - Always shown */}
      {isModuleEnabled('dashboard') && (
        <Tab.Screen
          name={ROUTES.DASHBOARD}
          component={DashboardScreen}
          options={{tabBarLabel: 'Home'}}
        />
      )}

      {/* Homework - Conditional */}
      {isModuleEnabled('homework') && (
        <Tab.Screen
          name={ROUTES.HOMEWORK}
          component={HomeworkScreen}
          options={tabOptions('homework', 'Homework')}
        />
      )}

      {/* Circulars - Conditional */}
      {isModuleEnabled('circulars') && (
        <Tab.Screen
          name={ROUTES.CIRCULARS}
          component={CircularsListScreen}
          options={tabOptions('circulars', 'Circulars')}
        />
      )}

      {/* Chat - Conditional */}
      {isModuleEnabled('chat') && (
        <Tab.Screen
          name={ROUTES.CHAT}
          component={ChatScreen}
          options={tabOptions('chat', 'Chat')}
        />
      )}

      {/* Profile - Always shown */}
      {isModuleEnabled('profile') && (
        <Tab.Screen
          name={ROUTES.PROFILE}
          component={ProfileScreen}
          options={{tabBarLabel: 'Profile'}}
        />
      )}
    </Tab.Navigator>
  );
};

/**
 * Main App Navigator - Shows screens based on enabled modules
 * Feature screens are conditionally included based on brand configuration
 */
const MainNavigator = () => {
  // Registered when any child has the menu; the screen itself redirects a
  // child without access (useModuleAccessGuard).
  const {isMenuEnabledForAny: isModuleEnabled} = useMenuAccess();

  return (
    <MainStack.Navigator
      screenOptions={{
        headerShown: false,
      }}>
      {/* Main Tab Navigator - Always present */}
      <MainStack.Screen name={ROUTES.MAIN_TABS} component={TabNavigator} />

      {/* Circular Detail - Show if circulars module is enabled */}
      {isModuleEnabled('circulars') && (
        <MainStack.Screen
          name={ROUTES.CIRCULAR_DETAIL}
          component={CircularDetailScreen}
        />
      )}

      {/* Homework Detail - Show if homework module is enabled */}
      {isModuleEnabled('homework') && (
        <MainStack.Screen
          name={ROUTES.HOMEWORK_DETAIL}
          component={HomeworkDetailScreen}
        />
      )}

      {/* Attendance - Conditional */}
      {isModuleEnabled('attendance') && (
        <MainStack.Screen
          name={ROUTES.ATTENDANCE}
          component={AttendanceScreen}
        />
      )}

      {/* Exam Schedule - Conditional */}
      {isModuleEnabled('exams') && (
        <MainStack.Screen
          name={ROUTES.EXAM_SCHEDULE}
          component={ExamScheduleScreen}
        />
      )}

      {/* Calendar - Conditional */}
      {isModuleEnabled('calendar') && (
        <MainStack.Screen name={ROUTES.CALENDAR} component={CalendarScreen} />
      )}

      {/* Fee Details - Conditional */}
      {isModuleEnabled('fees') && (
        <>
          <MainStack.Screen
            name={ROUTES.FEE_DETAILS}
            component={FeeDetailsScreen}
          />
          <MainStack.Screen
            name={ROUTES.PAYMENT_WEBVIEW}
            component={PaymentWebViewScreen}
          />
          <MainStack.Screen
            name={ROUTES.PAYMENT_PROCESSING}
            component={PaymentProcessingScreen}
          />
          <MainStack.Screen
            name={ROUTES.PAYMENT_RESULT}
            component={PaymentResultScreen}
          />
        </>
      )}

      {/* Gallery - Conditional */}
      {isModuleEnabled('gallery') && (
        <MainStack.Screen name={ROUTES.GALLERY} component={GalleryScreen} />
      )}

      {/* Timetable - Conditional */}
      {isModuleEnabled('timetable') && (
        <MainStack.Screen name={ROUTES.TIMETABLE} component={TimetableScreen} />
      )}

      {/* Marks - Conditional */}
      {isModuleEnabled('marks') && (
        <MainStack.Screen name={ROUTES.MARKS} component={MarksScreen} />
      )}

      {/* Report Card - opened from View Marks */}
      {isModuleEnabled('marks') && (
        <MainStack.Screen name={ROUTES.REPORT_CARD} component={ReportCardScreen} />
      )}

      {/* Parent Message - Always registered (visibility controlled in Dashboard) */}
      <MainStack.Screen
        name={ROUTES.PARENT_MESSAGES}
        component={ParentMessagesScreen}
      />
      <MainStack.Screen
        name={ROUTES.SEND_MESSAGE}
        component={SendMessageScreen}
      />

      {/* Leave Letter - Always registered (visibility controlled in Dashboard) */}
      <MainStack.Screen
        name={ROUTES.LEAVE_LETTER}
        component={LeaveLetterScreen}
      />

      {/* MCQ tests - visibility controlled by the 'mcq' parent menu */}
      <MainStack.Screen name={ROUTES.MCQ_TESTS} component={McqTestsScreen} />
      {/* The exam must not be swiped away: leaving is handled (and ends the test) in the screen */}
      <MainStack.Screen
        name={ROUTES.MCQ_EXAM}
        component={McqExamScreen}
        options={{gestureEnabled: false, animation: 'slide_from_bottom'}}
      />
      <MainStack.Screen name={ROUTES.MCQ_RESULT} component={McqResultScreen} />

      {/* Star Rewards - visibility controlled by the 'stars' parent menu */}
      <MainStack.Screen name={ROUTES.STARS} component={StarsScreen} />

      {/* Notification Settings - Always available (part of profile) */}
      <MainStack.Screen
        name={ROUTES.NOTIFICATION_SETTINGS}
        component={NotificationSettingsScreen}
      />

      {/* Change Password - Always available (part of profile) */}
      <MainStack.Screen
        name={ROUTES.CHANGE_PASSWORD}
        component={ChangePasswordScreen}
      />
    </MainStack.Navigator>
  );
};

/**
 * Password Setup Navigator - Shown when first-time user needs to create password
 */
const PasswordSetupNavigator = () => {
  return (
    <PasswordSetupStack.Navigator
      screenOptions={{
        headerShown: false,
      }}>
      <PasswordSetupStack.Screen
        name={ROUTES.CREATE_PASSWORD}
        component={CreatePasswordScreen}
      />
    </PasswordSetupStack.Navigator>
  );
};

// Root Navigator
export const Navigation = () => {
  const { isAuthenticated, isLoading, requiresPasswordSetup } = useAuth();
  const authType = useAuthType();

  if (isLoading) {
    return <Spinner fullScreen message="Loading..." />;
  }

  // Only show password setup for brands that use password auth (e.g. pssenior)
  const showPasswordSetup = requiresPasswordSetup && (authType === 'password' || authType === 'both');

  return (
    // DrawerProvider wraps the container so the side menu can render above the
    // whole app and navigate through navigationRef.
    <DrawerProvider>
      <NavigationContainer ref={navigationRef}>
        {isAuthenticated && showPasswordSetup ? (
          <PasswordSetupNavigator />
        ) : isAuthenticated ? (
          <MainNavigator />
        ) : (
          <AuthNavigator />
        )}
      </NavigationContainer>
    </DrawerProvider>
  );
};
