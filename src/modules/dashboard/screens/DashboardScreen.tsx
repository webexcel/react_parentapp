
import React, { useCallback, useMemo, useEffect } from 'react';
import {
  View,
  StyleSheet,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Dimensions,
  ActivityIndicator,
  Image,
  AppState,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import {
  Text,
  Icon,
  colors,
  spacing,
  SocialLinksSection,
} from '../../../design-system';
import { useAuth } from '../../../core/auth';
import { ROUTES } from '../../../core/constants';
import { useDashboard, useFlashMessage, useFlashSeen, flashIdOf } from '../hooks';
import { FlashMessageModal, FlashStatusStrip } from '../components';
import type { FlashMessage } from '../types/dashboard.types';
import { useIsModuleEnabled, useSocialLinks } from '../../../core/brand/featureFlags';
import { useMenuAccess } from '../../../core/menu';
import { useSchoolConfig } from '../../../core/config/useSchoolConfig';
import type { ModuleName } from '../../../core/brand/BrandContext';
import { useCirculars } from '../../circulars/hooks/useCirculars';
import { useDrawer } from '../../../app/components';
import { StarSummaryCard, StarFamilyCard } from '../../stars';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Student avatar colors
const avatarColors = [
  { bg: '#DBEAFE', text: '#2563EB' }, // blue
  { bg: '#F3E8FF', text: '#9333EA' }, // purple
  { bg: '#FCE7F3', text: '#DB2777' }, // pink
  { bg: '#D1FAE5', text: '#059669' }, // green
  { bg: '#FEF3C7', text: '#D97706' }, // amber
];

export const DashboardScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const { students, selectedStudentId, userData, selectStudent } = useAuth();
  // With 2+ children the hero card is the child selector: the selected child's
  // menus drive the tiles, drawer and tabs.
  const canSwitchStudent = students.length > 1;
  const [refreshing, setRefreshing] = React.useState(false);
  // Flash messages: status strip + popup (same behaviour as the teacher app).
  // flashAutoQueue = unread messages auto-playing 5 s each; null = opened by hand.
  const [showFlashModal, setShowFlashModal] = React.useState(false);
  const [flashIndex, setFlashIndex] = React.useState(0);
  const [flashAutoQueue, setFlashAutoQueue] = React.useState<FlashMessage[] | null>(null);
  const showFlashRef = React.useRef(false);
  showFlashRef.current = showFlashModal;
  const { seen: flashSeen, markSeen: markFlashSeen, loadSeen: loadFlashSeen } = useFlashSeen();
  const { refetch: refetchFlash } = useFlashMessage();

  // Feature flags - check which modules are enabled
  const isMarksEnabled = useIsModuleEnabled('marks');
  const isGalleryEnabled = useIsModuleEnabled('gallery');
  const isExamsEnabled = useIsModuleEnabled('exams');
  const isCalendarEnabled = useIsModuleEnabled('calendar');
  const isFeesEnabled = useIsModuleEnabled('fees');
  const isCircularsEnabled = useIsModuleEnabled('circulars');
  const isHomeworkEnabled = useIsModuleEnabled('homework');
  const isAttendanceEnabled = useIsModuleEnabled('attendance');
  const isTimetableEnabled = useIsModuleEnabled('timetable');
  const isParentMessageEnabled = useIsModuleEnabled('parentMessage');
  const isLeaveLetterEnabled = useIsModuleEnabled('leaveLetter');
  const isMcqEnabled = useIsModuleEnabled('mcq');
  const isStarsEnabled = useIsModuleEnabled('stars');
  // Bumped on focus / pull-to-refresh so the star card refetches with the rest.
  const [starsRefreshKey, setStarsRefreshKey] = React.useState(0);
  const { getMenu, configured: menusConfigured, refetch: refetchMenus, studentsWithMenu, isMenuEnabledFor } =
    useMenuAccess();

  // Brand social media links - empty when the brand configured none
  const socialItems = useSocialLinks();

  // Side menu
  const { openDrawer } = useDrawer();

  // Use dashboard hook for all data
  const {
    summary,
    byStudent,
    flashMessages,
    latestMessages,
    isLoading,
    isFetching,
    error,
    refresh,
  } = useDashboard();

  // School Settings → Parent App → acknowledge circulars on/off.
  const { circularAckEnabled } = useSchoolConfig();

  // Get circulars for pending acknowledge count
  const { circulars } = useCirculars();
  const pendingAcknowledgeCount = useMemo(
    () => circulars.filter((c) => !c.isAcknowledged).length,
    [circulars]
  );

  const selectedStudent = students.find((s) => s.id === selectedStudentId) || students[0];

  // Auto-fetch dashboard data when screen comes into focus. Menus are NOT
  // refetched here: getMenus runs after login / app open and on pull-to-refresh only.
  useFocusEffect(
    useCallback(() => {
      refresh();
      setStarsRefreshKey((k) => k + 1);
    }, [refresh])
  );

  // Unread flash messages pop up one by one (5 s each) when the app opens
  // after login and whenever it comes back from the background. Anything
  // shown is marked seen on this device, so it never auto-pops again.
  const showUnreadFlash = useCallback(async () => {
    if (showFlashRef.current) return;
    const [{ data }, seenIds] = await Promise.all([refetchFlash(), loadFlashSeen()]);
    const unread = ((data as FlashMessage[] | undefined) ?? []).filter((m) => !seenIds.includes(flashIdOf(m)));
    if (unread.length === 0 || showFlashRef.current) return;
    setFlashAutoQueue(unread);
    setFlashIndex(0);
    setShowFlashModal(true);
  }, [refetchFlash, loadFlashSeen]);

  useEffect(() => {
    showUnreadFlash();
    let prev = AppState.currentState;
    const sub = AppState.addEventListener('change', (state) => {
      if (prev === 'background' && state === 'active') showUnreadFlash();
      prev = state;
    });
    return () => sub.remove();
    // Mount only: the listener calls the latest showUnreadFlash via closure-safe deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openFlash = useCallback((index: number) => {
    setFlashAutoQueue(null);
    setFlashIndex(index);
    setShowFlashModal(true);
  }, []);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    refetchMenus();
    setStarsRefreshKey((k) => k + 1);
    await refresh();
    setRefreshing(false);
  }, [refresh, refetchMenus]);

  const getStudentInitial = (name: string) => {
    return name?.charAt(0)?.toUpperCase() || '?';
  };

  const getAvatarColor = (index: number) => {
    return avatarColors[index % avatarColors.length];
  };

  const getHomeworkStatusText = (pending: number, completed: number) => {
    if (pending === 0 && completed === 0) return 'No Homework';
    if (pending === 0 && completed > 0) return 'All Complete';
    return `${pending} Pending`;
  };

  // Attendance / homework cards list only the children who have that menu.
  // Colour follows the child's position in the full list so a child keeps the
  // same colour on every card.
  const attendanceData = useMemo(() => {
    return studentsWithMenu('attendance').map((student) => ({
      ...student,
      percentage: byStudent[student.id]?.attendancePercentage ?? 0,
      leaveCount: byStudent[student.id]?.leaveCount ?? 0,
      color: getAvatarColor(students.findIndex((s) => s.id === student.id)),
    }));
  }, [studentsWithMenu, students, byStudent]);

  const homeworkData = useMemo(() => {
    return studentsWithMenu('homework').map((student) => ({
      ...student,
      pending: byStudent[student.id]?.homeworkCount ?? 0,
      completed: byStudent[student.id]?.homeworkCompleted ?? 0,
      color: getAvatarColor(students.findIndex((s) => s.id === student.id)),
    }));
  }, [studentsWithMenu, students, byStudent]);

  const starsData = useMemo(() => {
    return studentsWithMenu('stars').map((student) => ({
      ...student,
      color: getAvatarColor(students.findIndex((s) => s.id === student.id)),
    }));
  }, [studentsWithMenu, students]);

  // With exactly one permitted child the compact card shows that child's
  // numbers, which may not be the selected child.
  const soloAttendance = attendanceData[0];
  const attSummary = {
    leaveCount: soloAttendance?.leaveCount ?? 0,
    todayAttendanceStatus:
      soloAttendance && soloAttendance.id === selectedStudentId ? summary.todayAttendanceStatus : 'Not Marked',
  };
  const hwSummary = {
    homeworkCount: homeworkData[0]?.pending ?? 0,
    homeworkCompleted: homeworkData[0]?.completed ?? 0,
  };

  // Transform API latest messages to news format
  const latestNews = useMemo(() => {
    if (latestMessages.length > 0) {
      return latestMessages.slice(0, 5).map((msg) => ({
        id: msg.sn,
        text: msg.Message,
        date: msg.SMSdate,
        type: msg.type,
      }));
    }
    // Fallback to empty array if no messages
    return [];
  }, [latestMessages]);

  // All quick access items with their enabled state
  const allQuickAccessItems = [
    {
      id: 'marks',
      enabled: isMarksEnabled,
      icon: 'star',
      title: 'View Marks',
      subtitle: 'Progress reports & grades',
      iconBg: '#FEF3C7',
      iconColor: '#D97706',
      halfWidth: true,
      onPress: () => navigation.navigate(ROUTES.MARKS),
    },
    {
      id: 'exams',
      enabled: isExamsEnabled,
      icon: 'eventNote',
      title: 'Exam Schedule',
      subtitle: 'Datesheet & syllabus',
      iconBg: '#FEE2E2',
      iconColor: '#DC2626',
      halfWidth: true,
      onPress: () => navigation.navigate(ROUTES.EXAM_SCHEDULE),
    },
    {
      id: 'gallery',
      enabled: isGalleryEnabled,
      icon: 'collections',
      title: 'Gallery',
      subtitle: 'Event photos & memories',
      iconBg: '#FCE7F3',
      iconColor: '#DB2777',
      halfWidth: true,
      onPress: () => navigation.navigate(ROUTES.GALLERY),
    },
    {
      id: 'calendar',
      enabled: isCalendarEnabled,
      icon: 'calendar',
      title: 'Calendar',
      subtitle: 'Holidays & events',
      iconBg: '#FFEDD5',
      iconColor: '#EA580C',
      halfWidth: true,
      onPress: () => navigation.navigate(ROUTES.CALENDAR),
    },
    {
      id: 'fees',
      enabled: isFeesEnabled,
      icon: 'payments',
      title: 'Fee Details',
      subtitle: 'Invoices & receipts',
      // The due status is the selected child's; show it only if that child has Fees.
      badge:
        summary.paymentStatus === 'Payment Due' && isMenuEnabledFor('fees', selectedStudentId)
          ? 'PAYMENT DUE'
          : undefined,
      badgeColor: '#FEE2E2',
      badgeTextColor: '#DC2626',
      iconBg: '#E0E7FF',
      iconColor: '#4F46E5',
      onPress: () => navigation.navigate(ROUTES.FEE_DETAILS),
    },
    {
      id: 'timetable',
      enabled: isTimetableEnabled,
      icon: 'schedule',
      title: 'Timetable',
      subtitle: 'Weekly class routine',
      iconBg: '#CFFAFE',
      iconColor: '#0891B2',
      onPress: () => navigation.navigate(ROUTES.TIMETABLE),
    },
    {
      id: 'parentMessage',
      enabled: isParentMessageEnabled,
      icon: 'message',
      title: 'Write to School',
      subtitle: 'Contact school',
      iconBg: '#F3E8FF',
      iconColor: '#9333EA',
      onPress: () => navigation.navigate(ROUTES.PARENT_MESSAGES),
    },
    {
      id: 'leaveLetter',
      enabled: isLeaveLetterEnabled,
      icon: 'calendar',
      title: 'Leave Letter',
      subtitle: 'Request student leave',
      iconBg: '#DCFCE7',
      iconColor: '#16A34A',
      onPress: () => navigation.navigate(ROUTES.LEAVE_LETTER),
    },
    {
      id: 'mcq',
      enabled: isMcqEnabled,
      icon: 'quiz',
      title: 'MCQ Tests',
      subtitle: 'Take online tests',
      iconBg: '#EDE7F6',
      iconColor: '#5E35B1',
      onPress: () => navigation.navigate(ROUTES.MCQ_TESTS),
    },
    {
      id: 'stars',
      enabled: isStarsEnabled,
      icon: 'star',
      title: 'Star Rewards',
      subtitle: 'Stars & leaderboard',
      iconBg: '#FFF7E6',
      iconColor: '#F59E0B',
      onPress: () => navigation.navigate(ROUTES.STARS),
    },
  ];

  // Filter to only show enabled modules. A school configured in SchoolTree
  // also decides which are tiles, their labels and their order.
  const menuOf = (id: string) => getMenu(id as ModuleName);
  const quickAccessItems = menusConfigured
    ? allQuickAccessItems
        .filter(item => item.enabled && menuOf(item.id)?.quickAccess === 1)
        .map(item => ({ ...item, title: menuOf(item.id)?.name || item.title }))
        .sort((a, b) => (menuOf(a.id)?.order ?? 0) - (menuOf(b.id)?.order ?? 0))
    : allQuickAccessItems.filter(item => item.enabled);

  const displayName = 'Parent';

  const handleCloseModal = useCallback(() => {
    setShowFlashModal(false);
    setFlashAutoQueue(null);
  }, []);

  const handleFlashShown = useCallback((m: FlashMessage) => markFlashSeen(flashIdOf(m)), [markFlashSeen]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.backgroundLight} />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            style={styles.menuButton}
            onPress={openDrawer}
            accessibilityRole="button"
            accessibilityLabel="Open menu"
          >
            <Icon name="menu" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Dashboard</Text>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      >
        {/* Flash message popup: auto-plays unread ones, or all when opened by hand */}
        <FlashMessageModal
          messages={flashAutoQueue ?? flashMessages}
          visible={showFlashModal}
          initialIndex={flashIndex}
          autoPlay={!!flashAutoQueue}
          onClose={handleCloseModal}
          onShow={handleFlashShown}
        />

        {/* Hero Section */}
        <View style={styles.heroSection}>
          <View style={styles.heroBackground}>
            <View style={styles.heroStudentsList}>
              {students.map((student, index) => (
                <React.Fragment key={student.id}>
                  {index > 0 && <View style={styles.heroStudentDivider} />}
                  <TouchableOpacity
                    style={[
                      styles.heroStudentRow,
                      canSwitchStudent && student.id === selectedStudentId && styles.heroStudentRowSelected,
                    ]}
                    disabled={!canSwitchStudent || student.id === selectedStudentId}
                    onPress={() => selectStudent(student.id)}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityState={{ selected: student.id === selectedStudentId }}
                  >
                    <View
                      style={[
                        styles.heroStudentAvatar,
                        { backgroundColor: getAvatarColor(index).bg }
                      ]}
                    >
                      {student.photo ? (
                        <Image
                          source={{ uri: student.photo }}
                          style={styles.heroStudentAvatarImage}
                        />
                      ) : (
                        <Text style={[styles.heroStudentAvatarText, { color: getAvatarColor(index).text }]}>
                          {getStudentInitial(student.name)}
                        </Text>
                      )}
                    </View>
                    <View style={styles.heroStudentInfo}>
                      <Text style={styles.heroStudentName} numberOfLines={1}>
                        {student.name}
                      </Text>
                      <Text style={styles.heroStudentDetails}>
                        {student.className} | Adm No: {student.admissionNo || student.studentId}
                      </Text>
                    </View>
                    {canSwitchStudent && student.id === selectedStudentId && (
                      <Icon name="check" size={22} color="#FFFFFF" />
                    )}
                  </TouchableOpacity>
                </React.Fragment>
              ))}
            </View>
          </View>
        </View>

        {/* Flash messages as WhatsApp-style status bubbles (tap -> popup) */}
        <FlashStatusStrip
          messages={flashMessages}
          seen={flashSeen}
          onOpen={openFlash}
          popupOpen={showFlashModal}
        />

        {/* Summary Cards */}
        <View style={styles.cardsContainer}>
          {/* Circulars Card */}
          {isCircularsEnabled && (
          <TouchableOpacity
            style={styles.circularsCard}
            onPress={() => navigation.navigate(ROUTES.CIRCULARS)}
          >
            <View style={styles.circularsContent}>
              <Text style={styles.cardLabel}>Circulars</Text>
              {(isLoading || isFetching) && !refreshing ? (
                <ActivityIndicator size="small" color={colors.primary} style={{ marginTop: spacing.xs }} />
              ) : (
                <View style={{ marginTop: spacing.xs }}>
                  {summary.circularsCount > 0 && (
                    <Text style={styles.circularsValue}>
                      {summary.circularsCount} New
                    </Text>
                  )}
                  {circularAckEnabled ? (
                    <Text style={[
                      summary.circularsCount > 0 ? styles.circularsSubValue : styles.circularsValue,
                    ]}>
                      {pendingAcknowledgeCount > 0 ? `${pendingAcknowledgeCount} Pending` : 'All Done'}
                    </Text>
                  ) : summary.circularsCount > 0 ? null : (
                    <Text style={styles.circularsValue}>No New</Text>
                  )}
                </View>
              )}
            </View>
            <View style={styles.circularsIcon}>
              <Icon name="campaign" size={24} color="#2563EB" />
            </View>
          </TouchableOpacity>
          )}

          {/* Homework Card - Bigger for 2+ students, compact for 1 */}
          {isHomeworkEnabled && (homeworkData.length >= 2 ? (
            <View style={styles.summaryCard}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardLabel}>Homework</Text>
                <View style={[styles.cardIconBadge, { backgroundColor: '#FFEDD5' }]}>
                  <Icon name="assignment" size={14} color="#EA580C" />
                </View>
              </View>
              <View style={styles.studentGrid}>
                {homeworkData.map((student, index) => (
                  <TouchableOpacity
                    key={student.id}
                    style={[
                      styles.studentColumn,
                      index === 0 && styles.studentColumnFirst,
                    ]}
                    onPress={() => navigation.navigate(ROUTES.HOMEWORK, { studentId: student.id })}
                  >
                    {student.photo ? (
                      <View
                        style={[
                          styles.studentAvatar,
                          {
                            backgroundColor: student.color.bg,
                            borderColor: student.color.text,
                          },
                        ]}
                      >
                        <Image
                          source={{ uri: student.photo }}
                          style={styles.studentAvatarImage}
                        />
                      </View>
                    ) : (
                      <>
                        <View
                          style={[
                            styles.studentAvatar,
                            {
                              backgroundColor: student.color.bg,
                              borderColor: student.color.text,
                            },
                          ]}
                        >
                          <Text style={[styles.studentAvatarText, { color: student.color.text }]}>
                            {getStudentInitial(student.name)}
                          </Text>
                        </View>
                        <Text style={styles.studentName} numberOfLines={1}>
                          {student.name}
                        </Text>
                      </>
                    )}
                    <Text style={[
                      styles.studentValue,
                      student.pending === 0 && student.completed > 0 && { color: colors.success }
                    ]}>
                      {getHomeworkStatusText(student.pending, student.completed)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.compactCard}
              onPress={() => navigation.navigate(ROUTES.HOMEWORK, { studentId: homeworkData[0]?.id })}
            >
              <View style={[styles.compactCardIcon, { backgroundColor: '#FFEDD5' }]}>
                <Icon name="homework" size={20} color="#EA580C" />
              </View>
              <View style={styles.compactCardContent}>
                <Text style={styles.cardLabel}>Homework</Text>
                <Text style={[
                  styles.compactCardValue,
                  hwSummary.homeworkCount === 0 && hwSummary.homeworkCompleted > 0 && { color: colors.success }
                ]}>
                  {getHomeworkStatusText(hwSummary.homeworkCount, hwSummary.homeworkCompleted)}
                </Text>
              </View>
              {/* Only show badge if there's homework (pending or completed) */}
              {(hwSummary.homeworkCount > 0 || hwSummary.homeworkCompleted > 0) && (
                <View style={[
                  styles.compactCardBadge,
                  { backgroundColor: hwSummary.homeworkCount === 0 ? '#D1FAE5' : '#FFEDD5' }
                ]}>
                  <Text style={[
                    styles.compactCardBadgeText,
                    { color: hwSummary.homeworkCount === 0 ? colors.success : '#EA580C' }
                  ]}>
                    {hwSummary.homeworkCount === 0 ? 'DONE' : 'PENDING'}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          ))}

          {/* Attendance Card - Bigger for 2+ students, compact for 1 */}
          {isAttendanceEnabled && (attendanceData.length >= 2 ? (
            <View style={styles.summaryCard}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardLabel}>Attendance</Text>
                <View style={[styles.cardIconBadge, { backgroundColor: '#D1FAE5' }]}>
                  <Icon name="check" size={14} color="#059669" />
                </View>
              </View>
              <View style={styles.studentGrid}>
                {attendanceData.map((student, index) => (
                  <TouchableOpacity
                    key={student.id}
                    style={[
                      styles.studentColumn,
                      index === 0 && styles.studentColumnFirst,
                    ]}
                    onPress={() => navigation.navigate(ROUTES.ATTENDANCE, { studentId: student.id })}
                  >
                    {student.photo ? (
                      <View
                        style={[
                          styles.studentAvatar,
                          {
                            backgroundColor: student.color.bg,
                            borderColor: student.color.text,
                          },
                        ]}
                      >
                        <Image
                          source={{ uri: student.photo }}
                          style={styles.studentAvatarImage}
                        />
                      </View>
                    ) : (
                      <>
                        <View
                          style={[
                            styles.studentAvatar,
                            {
                              backgroundColor: student.color.bg,
                              borderColor: student.color.text,
                            },
                          ]}
                        >
                          <Text style={[styles.studentAvatarText, { color: student.color.text }]}>
                            {getStudentInitial(student.name)}
                          </Text>
                        </View>
                        <Text style={styles.studentName} numberOfLines={1}>
                          {student.name}
                        </Text>
                      </>
                    )}
                    <Text style={styles.studentValue}>{student.leaveCount} Absent</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.compactCard}
              onPress={() => navigation.navigate(ROUTES.ATTENDANCE, { studentId: soloAttendance?.id })}
            >
              <View style={[styles.compactCardIcon, { backgroundColor: '#D1FAE5' }]}>
                <Icon name="attendance" size={20} color="#059669" />
              </View>
              <View style={styles.compactCardContent}>
                <Text style={styles.cardLabel}>Attendance</Text>
                <Text style={styles.compactCardValue}>{attSummary.leaveCount} Absent</Text>
              </View>
              <View style={[
                styles.compactCardBadge,
                {
                  backgroundColor: attSummary.todayAttendanceStatus?.toLowerCase() === 'present'
                    ? '#D1FAE5'
                    : attSummary.todayAttendanceStatus?.toLowerCase() === 'absent'
                    ? '#FEE2E2'
                    : '#FEF3C7'
                }
              ]}>
                <Text style={[
                  styles.compactCardBadgeText,
                  {
                    color: attSummary.todayAttendanceStatus?.toLowerCase() === 'present'
                      ? '#059669'
                      : attSummary.todayAttendanceStatus?.toLowerCase() === 'absent'
                      ? '#DC2626'
                      : '#D97706'
                  }
                ]}>
                  {attSummary.todayAttendanceStatus?.toUpperCase() || 'NOT MARKED'}
                </Text>
              </View>
            </TouchableOpacity>
          ))}

          {/* Star Rewards — one column per child (2+ children with the stars
              menu), else the single child's card. Hidden when the school has
              stars off. */}
          {isStarsEnabled && (starsData.length >= 2 ? (
            <StarFamilyCard
              students={starsData}
              refreshKey={starsRefreshKey}
              onPressStudent={(studentId) => navigation.navigate(ROUTES.STARS, { studentId })}
            />
          ) : starsData.length === 1 ? (
            <StarSummaryCard
              studentId={starsData[0].id}
              refreshKey={starsRefreshKey}
              onPress={() => navigation.navigate(ROUTES.STARS, { studentId: starsData[0].id })}
            />
          ) : null)}
        </View>


        {/* Latest News */}
        {latestNews.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Latest News</Text>
              <TouchableOpacity onPress={() => navigation.navigate(ROUTES.CIRCULARS)}>
                <Text style={styles.viewAllText}>View All</Text>
              </TouchableOpacity>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.newsContainer}
              contentContainerStyle={styles.newsContent}
            >
              {latestNews.map((news) => (
                <TouchableOpacity
                  key={news.id}
                  style={styles.newsCard}
                  onPress={() => navigation.navigate(ROUTES.CIRCULARS)}
                >
                  <Text style={styles.newsText}>{news.text}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Quick Access */}
        {quickAccessItems.length > 0 && (
          <View style={styles.section}>
            <View style={styles.quickAccessHeader}>
              <Icon name="gridView" size={20} color="#2563EB" />
              <Text style={styles.quickAccessHeaderTitle}>Quick Access</Text>
            </View>

            <View style={styles.quickAccessList}>
              {/* Render items in rows of 2 */}
              {Array.from({ length: Math.ceil(quickAccessItems.length / 2) }, (_, rowIndex) => (
                <View key={rowIndex} style={styles.quickAccessRow}>
                  {quickAccessItems.slice(rowIndex * 2, rowIndex * 2 + 2).map((item) => (
                    <TouchableOpacity
                      key={item.id}
                      style={styles.quickAccessGridItem}
                      onPress={item.onPress}
                    >
                      <View style={[styles.quickAccessIcon, { backgroundColor: item.iconBg }]}>
                        <Icon name={item.icon as any} size={20} color={item.iconColor} />
                      </View>
                      <Text style={styles.quickAccessGridTitle}>{item.title}</Text>
                      <Text style={styles.quickAccessGridSubtitle}>{item.subtitle}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Social Media */}
        <SocialLinksSection items={socialItems} style={styles.section} />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgroundLight,
  },
  heroSection: {
    paddingHorizontal: spacing.base,
    marginBottom: spacing.md,
  },
  heroBackground: {
    backgroundColor: '#2563EB',
    borderRadius: 20,
    padding: spacing.base,
    overflow: 'hidden',
  },
  heroStudentsList: {
    gap: spacing.md,
  },
  heroStudentDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    marginVertical: spacing.xs,
  },
  heroStudentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    marginHorizontal: -spacing.sm,
  },
  heroStudentRowSelected: {
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  heroStudentAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  heroStudentAvatarImage: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  heroStudentAvatarText: {
    fontSize: 18,
    fontWeight: '700',
  },
  heroStudentInfo: {
    flex: 1,
    marginLeft: spacing.md,
  },
  heroStudentName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  heroStudentDetails: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.8)',
    marginTop: 2,
    fontWeight: '500',
  },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    backgroundColor: colors.backgroundLight,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  menuButton: {
    padding: spacing.xs,
    marginRight: spacing.sm,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: spacing['2xl'],
  },
  studentSelectorContainer: {
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  studentSelectorContent: {
    paddingHorizontal: spacing.base,
  },
  studentChip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: 999,
    backgroundColor: colors.surfaceLight,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: spacing.sm,
  },
  studentChipSelected: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  studentChipText: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  studentChipTextSelected: {
    color: '#FFFFFF',
  },
  welcomeSection: {
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.base,
  },
  welcomeTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  welcomeSubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  cardsContainer: {
    paddingHorizontal: spacing.base,
    gap: spacing.md,
  },
  summaryCard: {
    backgroundColor: colors.surfaceLight,
    borderRadius: 16,
    padding: spacing.base,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  cardLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  cardIconBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  studentGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  studentColumn: {
    alignItems: 'center',
    flex: 1,
    borderLeftWidth: 1,
    borderLeftColor: colors.border,
    paddingHorizontal: spacing.xs,
  },
  studentColumnFirst: {
    borderLeftWidth: 0,
  },
  studentAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
    borderWidth: 1,
    padding: 3,
  },
  studentAvatarImage: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  studentAvatarText: {
    fontSize: 14,
    fontWeight: '700',
  },
  studentValue: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  studentName: {
    fontSize: 11,
    fontWeight: '500',
    color: colors.textMuted,
    marginTop: 2,
  },
  studentStatus: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  circularsCard: {
    backgroundColor: colors.surfaceLight,
    borderRadius: 16,
    padding: spacing.base,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  circularsContent: {
    flex: 1,
  },
  circularsValue: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: spacing.xs,
  },
  circularsSubValue: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary,
    marginTop: 2,
  },
  circularsIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactCard: {
    backgroundColor: colors.surfaceLight,
    borderRadius: 16,
    padding: spacing.base,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
  },
  compactCardIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactCardContent: {
    flex: 1,
    marginLeft: spacing.md,
  },
  compactCardValue: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: spacing.xs,
  },
  compactCardBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: 6,
  },
  compactCardBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  section: {
    marginTop: spacing.xl,
    paddingHorizontal: spacing.base,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  viewAllText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2563EB',
  },
  newsContainer: {
    marginHorizontal: -spacing.base,
  },
  newsContent: {
    paddingHorizontal: spacing.base,
  },
  newsCard: {
    width: SCREEN_WIDTH * 0.55,
    backgroundColor: colors.surfaceLight,
    borderRadius: 16,
    padding: spacing.base,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: spacing.md,
    minHeight: 80,
    justifyContent: 'center',
  },
  newsText: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.textPrimary,
    lineHeight: 20,
  },
  quickAccessHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  quickAccessHeaderTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
    marginLeft: spacing.sm,
  },
  quickAccessList: {
    gap: spacing.md,
  },
  quickAccessFullItem: {
    backgroundColor: colors.surfaceLight,
    borderRadius: 16,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
  },
  quickAccessIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickAccessTextContainer: {
    flex: 1,
    marginLeft: spacing.md,
  },
  quickAccessItemTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  quickAccessItemSubtitle: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  quickAccessBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: 6,
  },
  quickAccessBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  quickAccessRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  quickAccessGridItem: {
    flex: 1,
    backgroundColor: colors.surfaceLight,
    borderRadius: 16,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  quickAccessGridTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
    marginTop: spacing.sm,
  },
  quickAccessGridSubtitle: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  attendanceStats: {
    alignItems: 'center',
    marginTop: spacing.xs,
  },
  leaveCountText: {
    fontSize: 10,
    fontWeight: '500',
    color: colors.textMuted,
    marginTop: 2,
  },
  attendanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  leaveCountBadge: {
    fontSize: 12,
    fontWeight: '600',
    color: '#059669',
    backgroundColor: '#D1FAE5',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: 6,
  },
});
