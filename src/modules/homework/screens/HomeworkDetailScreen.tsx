import React, { useState, useCallback } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Linking,
  Image,
  Dimensions,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Video from 'react-native-video';
import ReactNativeBlobUtil from 'react-native-blob-util';
import FileViewer from 'react-native-file-viewer';
import {
  ScreenHeader,
  Text,
  LinkedText,
  Badge,
  Icon,
  AudioPlayer,
  colors,
  spacing,
  borderRadius,
  shadows,
} from '../../../design-system';
import { Homework, HomeworkAttachment } from '../types/homework.types';
import { useHomework } from '../hooks/useHomework';
import { ZoomableImage } from '../components/ZoomableImage';
import {
  formatHomeworkDate,
  getHomeworkBadgeLabel,
  getHomeworkStatusVariant,
} from '../utils/homeworkDisplay';
import { AppAlert } from '../../../design-system/molecules/AppAlert';
import { useModuleAccessGuard } from '../../../core/menu';
import { useSchoolConfig } from '../../../core/config/useSchoolConfig';

const { width: screenWidth } = Dimensions.get('window');

type RouteParams = {
  HomeworkDetail: { homework: Homework };
};

export const HomeworkDetailScreen: React.FC = () => {
  useModuleAccessGuard('homework');
  const navigation = useNavigation();
  const route = useRoute<RouteProp<RouteParams, 'HomeworkDetail'>>();
  const { homework: routeHomework } = route.params;
  const { homework: homeworkList, acknowledgeHomeworkAsync } = useHomework();
  const { homeworkCompleteEnabled } = useSchoolConfig();

  // Prefer the live copy so "Mark as Complete" reflects the refetched status.
  const homework = homeworkList.find(h => h.id === routeHomework.id) || routeHomework;

  const [imageViewerVisible, setImageViewerVisible] = useState(false);
  const [imageViewerIndex, setImageViewerIndex] = useState(0);
  const [isImageZoomed, setIsImageZoomed] = useState(false);
  const [playingVideoId, setPlayingVideoId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [isCompleting, setIsCompleting] = useState(false);

  const imageAttachments = homework.attachments.filter(a => a.type === 'image');
  const audioAttachments = homework.attachments.filter(a => a.type === 'audio');
  const videoAttachments = homework.attachments.filter(a => a.type === 'video');
  const pdfAttachments = homework.attachments.filter(a => a.type === 'pdf');
  const docAttachments = homework.attachments.filter(a => a.type === 'document');

  // The API sends one message as both title and description; show it once.
  const sameText = homework.title.trim() === homework.description.trim();

  const openImageViewer = useCallback((index: number) => {
    setImageViewerIndex(index);
    setImageViewerVisible(true);
  }, []);

  const closeImageViewer = useCallback(() => {
    setImageViewerVisible(false);
    setIsImageZoomed(false);
  }, []);

  const openPdf = useCallback(async (url: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      AppAlert.alert('Error', 'Could not open PDF.');
    }
  }, []);

  const downloadAndOpenDocument = useCallback(async (attachment: HomeworkAttachment) => {
    try {
      setDownloadingId(attachment.id);
      const fileName = attachment.url.split('/').pop() || `document_${Date.now()}`;
      // App cache, not DownloadManager: the file viewer cannot open files
      // DownloadManager keeps in its private cache.
      const filePath = `${ReactNativeBlobUtil.fs.dirs.CacheDir}/${fileName}`;

      const res = await ReactNativeBlobUtil.config({
        fileCache: true,
        path: filePath,
      }).fetch('GET', attachment.url);

      const status = res.info().status;
      if (status < 200 || status >= 300) {
        throw new Error(`HTTP ${status}`);
      }

      await FileViewer.open(res.path(), { showOpenWithDialog: true });
    } catch {
      AppAlert.alert('Error', 'Could not download or open the file.');
    } finally {
      setDownloadingId(null);
    }
  }, []);

  const handleMarkComplete = () => {
    AppAlert.alert(
      'Mark as Complete',
      'Are you sure you want to mark this homework as complete?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: async () => {
            try {
              setIsCompleting(true);
              await acknowledgeHomeworkAsync(homework.id);
              AppAlert.alert('Success', 'Homework marked as complete');
            } catch (error: any) {
              AppAlert.alert('Error', error.message || 'Failed to mark homework as complete');
            } finally {
              setIsCompleting(false);
            }
          },
        },
      ],
    );
  };

  const isCompleted = homework.status === 'completed';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader title="Homework" showBack onBack={() => navigation.goBack()} />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Header: subject, status, dates, teacher */}
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <View
              style={[styles.subjectTag, { backgroundColor: `${homework.subjectColor}15` }]}
            >
              <View style={[styles.subjectDot, { backgroundColor: homework.subjectColor }]} />
              <Text variant="caption" semibold style={{ color: homework.subjectColor }}>
                {homework.subject}
              </Text>
            </View>
            <Badge
              label={getHomeworkBadgeLabel(homework)}
              variant={getHomeworkStatusVariant(homework.status)}
              size="sm"
            />
          </View>

          <View style={styles.metaRow}>
            <View style={styles.metaItem}>
              <Icon name="calendar" size={16} color={colors.textMuted} />
              <Text variant="caption" color="muted" style={styles.metaText}>
                Posted: {formatHomeworkDate(homework.assignedDate)}
              </Text>
            </View>
            {homework.hasDueDate !== false && (
              <View style={styles.metaItem}>
                <Icon name="calendar" size={16} color={colors.textMuted} />
                <Text variant="caption" color="muted" style={styles.metaText}>
                  Due: {formatHomeworkDate(homework.dueDate)}
                </Text>
              </View>
            )}
            {!!homework.teacherName && (
              <View style={styles.metaItem}>
                <Icon name="profile" size={16} color={colors.textMuted} />
                <Text variant="caption" color="muted" style={styles.metaText}>
                  {homework.teacherName}
                </Text>
              </View>
            )}
          </View>

          {!sameText && (
            <Text variant="h3" style={styles.title}>
              {homework.title}
            </Text>
          )}
        </View>

        {/* Full message */}
        <View style={styles.card}>
          <LinkedText variant="body" style={styles.bodyText}>
            {sameText ? homework.title : homework.description}
          </LinkedText>
        </View>

        {/* Images - tap for the full-screen zoomable viewer */}
        {imageAttachments.length > 0 && (
          <View style={styles.imagesCard}>
            {imageAttachments.map((attachment, index) => (
              <TouchableOpacity
                key={attachment.id || index}
                onPress={() => openImageViewer(index)}
                activeOpacity={0.9}
                style={index > 0 ? styles.imageSpacing : undefined}
              >
                <Image
                  source={{ uri: attachment.url }}
                  style={styles.fullImage}
                  resizeMode="contain"
                />
              </TouchableOpacity>
            ))}
          </View>
        )}

        {audioAttachments.length > 0 && (
          <View style={styles.card}>
            <Text variant="bodySmall" semibold color="secondary" style={styles.sectionTitle}>
              Audio
            </Text>
            {audioAttachments.map((attachment, index) => (
              <View key={attachment.id || index} style={index > 0 ? styles.imageSpacing : undefined}>
                <AudioPlayer url={attachment.url} title={attachment.name} />
              </View>
            ))}
          </View>
        )}

        {videoAttachments.length > 0 && (
          <View style={styles.card}>
            <Text variant="bodySmall" semibold color="secondary" style={styles.sectionTitle}>
              Videos
            </Text>
            {videoAttachments.map((attachment, index) => (
              <View key={attachment.id || index} style={styles.videoContainer}>
                {playingVideoId === attachment.id ? (
                  <View style={styles.videoPlayerWrapper}>
                    <Video
                      source={{ uri: attachment.url }}
                      style={styles.inlineVideo}
                      controls
                      resizeMode="contain"
                      onEnd={() => setPlayingVideoId(null)}
                      onError={() => {
                        setPlayingVideoId(null);
                        AppAlert.alert('Error', 'Could not play video.');
                      }}
                    />
                  </View>
                ) : (
                  <TouchableOpacity
                    style={styles.videoPlaceholder}
                    onPress={() => setPlayingVideoId(attachment.id)}
                    activeOpacity={0.8}
                  >
                    <Icon name="playCircle" size={40} color="#FFFFFF" />
                    <Text variant="caption" style={styles.videoLabel}>
                      Tap to play
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </View>
        )}

        {pdfAttachments.length > 0 && (
          <View style={styles.card}>
            <Text variant="bodySmall" semibold color="secondary" style={styles.sectionTitle}>
              Documents
            </Text>
            {pdfAttachments.map((attachment, index) => (
              <TouchableOpacity
                key={attachment.id || index}
                style={styles.attachmentItem}
                onPress={() => openPdf(attachment.url)}
                activeOpacity={0.7}
              >
                <View style={[styles.attachmentIconContainer, { backgroundColor: `${colors.error}15` }]}>
                  <Icon name="pdf" size={24} color={colors.error} />
                </View>
                <View style={styles.attachmentInfo}>
                  <Text variant="body" semibold>PDF</Text>
                  <Text variant="caption" color="muted">Tap to open</Text>
                </View>
                <Icon name="chevronRight" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            ))}
          </View>
        )}

        {docAttachments.length > 0 && (
          <View style={styles.card}>
            <Text variant="bodySmall" semibold color="secondary" style={styles.sectionTitle}>
              Files
            </Text>
            {docAttachments.map((attachment, index) => {
              const isDownloading = downloadingId === attachment.id;
              return (
                <TouchableOpacity
                  key={attachment.id || index}
                  style={styles.attachmentItem}
                  onPress={() => downloadAndOpenDocument(attachment)}
                  activeOpacity={0.7}
                  disabled={isDownloading}
                >
                  <View style={[styles.attachmentIconContainer, { backgroundColor: `${colors.textSecondary}15` }]}>
                    {isDownloading ? (
                      <ActivityIndicator size="small" color={colors.textSecondary} />
                    ) : (
                      <Icon name="attachment" size={24} color={colors.textSecondary} />
                    )}
                  </View>
                  <View style={styles.attachmentInfo}>
                    <Text variant="body" semibold>{attachment.name}</Text>
                    <Text variant="caption" color="muted">
                      {isDownloading ? 'Downloading...' : 'Tap to download & open'}
                    </Text>
                  </View>
                  <Icon name="chevronRight" size={20} color={colors.textMuted} />
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Completion (School Settings → Parent App can turn the button off) */}
        {!homeworkCompleteEnabled && !isCompleted ? null : isCompleted ? (
          <View style={styles.completedContainer}>
            <Icon name="check" size={22} color={colors.success} />
            <Text variant="body" style={styles.completedText}>Completed</Text>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.completeButton}
            onPress={handleMarkComplete}
            activeOpacity={0.7}
            disabled={isCompleting}
          >
            <Icon name="check" size={20} color="#FFFFFF" />
            <Text variant="body" style={styles.completeButtonText}>
              {isCompleting ? 'Marking...' : 'Mark as Complete'}
            </Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* Full-screen image viewer */}
      <Modal
        visible={imageViewerVisible}
        transparent
        animationType="fade"
        onRequestClose={closeImageViewer}
      >
        <View style={styles.imageViewerModal}>
          <TouchableOpacity style={styles.imageViewerClose} onPress={closeImageViewer}>
            <Icon name="close" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            contentOffset={{ x: imageViewerIndex * screenWidth, y: 0 }}
            onMomentumScrollEnd={e => {
              setImageViewerIndex(Math.round(e.nativeEvent.contentOffset.x / screenWidth));
            }}
            scrollEnabled={!isImageZoomed}
          >
            {imageAttachments.map((attachment, index) => (
              <ZoomableImage
                key={attachment.id || index}
                uri={attachment.url}
                active={imageViewerIndex === index}
                onZoomChange={setIsImageZoomed}
              />
            ))}
          </ScrollView>
          {imageAttachments.length > 1 && (
            <Text variant="caption" style={styles.imageViewerCounter}>
              {imageViewerIndex + 1} / {imageAttachments.length}
            </Text>
          )}
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgroundLight,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: spacing.base,
    paddingBottom: spacing['2xl'],
  },
  card: {
    backgroundColor: colors.surfaceLight,
    borderRadius: borderRadius.xl,
    padding: spacing.base,
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  subjectTag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.md,
  },
  subjectDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: spacing.xs,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: spacing.base,
    marginTop: spacing.xs,
  },
  metaText: {
    marginLeft: spacing.xs,
  },
  title: {
    marginTop: spacing.md,
  },
  bodyText: {
    lineHeight: 24,
  },
  imagesCard: {
    backgroundColor: colors.surfaceLight,
    borderRadius: borderRadius.xl,
    padding: spacing.sm,
    marginBottom: spacing.md,
    ...shadows.sm,
    overflow: 'hidden',
  },
  imageSpacing: {
    marginTop: spacing.sm,
  },
  fullImage: {
    width: screenWidth - spacing.base * 2 - spacing.sm * 2,
    height: 250,
    borderRadius: borderRadius.lg,
  },
  sectionTitle: {
    marginBottom: spacing.md,
  },
  videoContainer: {
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    marginBottom: spacing.sm,
  },
  videoPlayerWrapper: {
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    backgroundColor: '#000000',
  },
  inlineVideo: {
    width: '100%',
    height: 220,
  },
  videoPlaceholder: {
    backgroundColor: '#1a1a2e',
    height: 200,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoLabel: {
    color: '#FFFFFF',
    marginTop: spacing.xs,
  },
  attachmentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  attachmentIconContainer: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  attachmentInfo: {
    flex: 1,
  },
  completeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: borderRadius.xl,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    marginTop: spacing.md,
    ...shadows.sm,
  },
  completeButtonText: {
    marginLeft: spacing.sm,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  completedContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: `${colors.success}20`,
    borderRadius: borderRadius.xl,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    marginTop: spacing.md,
  },
  completedText: {
    marginLeft: spacing.sm,
    color: colors.success,
    fontWeight: '700',
  },
  imageViewerModal: {
    flex: 1,
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageViewerClose: {
    position: 'absolute',
    top: 50,
    right: 20,
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageViewerCounter: {
    position: 'absolute',
    bottom: 50,
    alignSelf: 'center',
    color: '#FFFFFF',
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
});
